import {
  Injectable,
  ServiceUnavailableException,
  NotFoundException,
} from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import Anthropic from "@anthropic-ai/sdk";
import { db, issues, projects, labels, comments } from "@planr/db";
import { eq, and } from "drizzle-orm";
import { AppConfigService } from "../config/app-config.service";
import type {
  AiCreateIssueResponse,
  AiSummarizeResponse,
} from "@planr/schemas";

// ── System prompt (stable → cached on first request) ─────────────────────────
//
// Prefix-match caching: this string must not change between requests.
// Dynamic context (project name, issue details) goes in the user message only.

const SYSTEM_PROMPT = `\
You are an AI assistant embedded in Planr, a modern project management tool.
Your role is to help engineering teams work more effectively by:
- Generating well-structured issue descriptions
- Suggesting appropriate priorities
- Breaking complex issues into actionable sub-tasks
- Summarizing issue threads clearly

Rules:
- Always respond with a valid JSON object and nothing else — no markdown fences, no prose.
- Be concise, specific, and actionable.
- Use language appropriate for a software engineering context.
- Do not hallucinate data not provided in the context.`;

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Extract the first text block from a Claude response, skipping thinking blocks. */
function extractText(content: Anthropic.Messages.ContentBlock[]): string {
  const block = content.find((b) => b.type === "text");
  if (!block || block.type !== "text") {
    throw new Error("No text block in Claude response");
  }
  return block.text.trim();
}

/** Parse JSON, stripping markdown code fences if present (defensive). */
function parseJson<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class AiService {
  private readonly anthropic: Anthropic | null;

  constructor(
    @InjectPinoLogger(AiService.name)
    private readonly logger: PinoLogger,
    private readonly config: AppConfigService,
  ) {
    const apiKey = config.anthropicApiKey;
    this.anthropic = apiKey ? new Anthropic({ apiKey }) : null;

    if (!apiKey) {
      this.logger.warn(
        "ANTHROPIC_API_KEY not set — AI endpoints will return 503",
      );
    }
  }

  // ── Guard ──────────────────────────────────────────────────────────────────

  private get client(): Anthropic {
    if (!this.anthropic) {
      throw new ServiceUnavailableException(
        "AI features are not configured (ANTHROPIC_API_KEY missing)",
      );
    }
    return this.anthropic;
  }

  // ── Core call ──────────────────────────────────────────────────────────────

  private async call(userMessage: string): Promise<string> {
    const response = await this.client.messages.create({
      model: "claude-opus-4-6",
      max_tokens: 4096,
      // Adaptive thinking: Claude decides when/how much to think
      thinking: { type: "adaptive" },
      // Low effort for synchronous API endpoints — keeps latency reasonable
      output_config: { effort: "low" },
      // Cache the stable system prompt (~1.25× write cost on first call,
      // then ~0.1× on subsequent calls once cached)
      cache_control: { type: "ephemeral" },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMessage }],
    });

    this.logger.debug(
      {
        inputTokens: response.usage.input_tokens,
        cacheRead: response.usage.cache_read_input_tokens,
        cacheWrite: response.usage.cache_creation_input_tokens,
        outputTokens: response.usage.output_tokens,
      },
      "Claude usage",
    );

    return extractText(response.content);
  }

  // ── generateIssue ──────────────────────────────────────────────────────────

  async generateIssue(
    prompt: string,
    projectId: string,
  ): Promise<AiCreateIssueResponse> {
    // Look up project context for better generation
    const [project] = await db
      .select({ name: projects.name, description: projects.description })
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);

    if (!project) throw new NotFoundException("Project not found");

    const workspaceLabels = await db
      .select({ name: labels.name })
      .from(labels)
      .where(eq(labels.projectId, projectId));

    const labelNames = workspaceLabels.map((l) => l.name).join(", ") || "none";

    const raw = await this.call(
      `Project: ${project.name}${project.description ? ` — ${project.description}` : ""}
Available labels: ${labelNames}
User request: ${prompt}

Generate a Planr issue. Respond with exactly this JSON shape:
{
  "title": "short, imperative issue title (≤80 chars)",
  "description": "2-4 sentence markdown description explaining the what and why",
  "priority": "urgent" | "high" | "medium" | "low" | "none",
  "labelSuggestions": ["label name", ...] (subset of available labels, or [] if none fit)
}`,
    );

    return parseJson<AiCreateIssueResponse>(raw);
  }

  // ── summarizeIssue ─────────────────────────────────────────────────────────

  async summarizeIssue(issueId: string): Promise<AiSummarizeResponse> {
    const [issue] = await db
      .select({
        title: issues.title,
        description: issues.description,
        priority: issues.priority,
      })
      .from(issues)
      .where(eq(issues.id, issueId))
      .limit(1);

    if (!issue) throw new NotFoundException("Issue not found");

    const issueComments = await db
      .select({ content: comments.content })
      .from(comments)
      .where(eq(comments.issueId, issueId));

    // Strip HTML tags from comment content for cleaner prompts
    const commentText = issueComments
      .map(
        (c, i) =>
          `Comment ${i + 1}: ${c.content.replace(/<[^>]+>/g, " ").trim()}`,
      )
      .join("\n");

    const raw = await this.call(
      `Issue: ${issue.title}
Priority: ${issue.priority}
Description: ${issue.description ?? "(none)"}
${commentText ? `\nComments:\n${commentText}` : ""}

Summarize this issue. Respond with exactly this JSON shape:
{
  "summary": "1-2 sentence plain-language summary of the issue and its current state",
  "keyPoints": ["actionable point 1", "actionable point 2", ...] (3-5 points)
}`,
    );

    return parseJson<AiSummarizeResponse>(raw);
  }

  // ── suggestPriority ────────────────────────────────────────────────────────

  async suggestPriority(
    title: string,
    description?: string,
  ): Promise<{
    priority: "urgent" | "high" | "medium" | "low" | "none";
    reasoning: string;
  }> {
    const raw = await this.call(
      `Issue title: ${title}${description ? `\nDescription: ${description}` : ""}

Suggest a priority level for this issue. Consider: urgency, user impact, scope, and typical engineering risk.
Respond with exactly this JSON shape:
{
  "priority": "urgent" | "high" | "medium" | "low" | "none",
  "reasoning": "1-2 sentence explanation of the priority choice"
}`,
    );

    return parseJson(raw);
  }

  // ── breakdownIssue ─────────────────────────────────────────────────────────

  async breakdownIssue(
    issueId: string,
  ): Promise<{ subTasks: Array<{ title: string; description: string }> }> {
    const [issue] = await db
      .select({ title: issues.title, description: issues.description })
      .from(issues)
      .where(eq(issues.id, issueId))
      .limit(1);

    if (!issue) throw new NotFoundException("Issue not found");

    const raw = await this.call(
      `Issue: ${issue.title}
Description: ${issue.description ?? "(none)"}

Break this issue into 3-7 concrete, independently-deliverable sub-tasks.
Each sub-task should be small enough to complete in 1-2 days.
Respond with exactly this JSON shape:
{
  "subTasks": [
    { "title": "short imperative title (≤60 chars)", "description": "1-2 sentence explanation" },
    ...
  ]
}`,
    );

    return parseJson(raw);
  }
}
