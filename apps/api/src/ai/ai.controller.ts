import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { aiContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { AiService } from "./ai.service";

// AI endpoints use a stricter throttle than the global 100 req/min default
// because each request hits the Anthropic API (latency + cost).
@Throttle({ default: { ttl: 60_000, limit: 10 } })
@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  // ── Generate issue ─────────────────────────────────────────────────────────

  @TsRestHandler(aiContract.generateIssue)
  generateIssue() {
    return tsRestHandler(aiContract.generateIssue, async ({ body }) => {
      const data = await this.aiService.generateIssue(
        body.prompt,
        body.projectId,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Summarize issue ────────────────────────────────────────────────────────

  @TsRestHandler(aiContract.summarizeIssue)
  summarizeIssue() {
    return tsRestHandler(aiContract.summarizeIssue, async ({ body }) => {
      const data = await this.aiService.summarizeIssue(body.issueId);
      return { status: 200 as const, body: data };
    });
  }

  // ── Suggest priority ───────────────────────────────────────────────────────

  @TsRestHandler(aiContract.suggestPriority)
  suggestPriority() {
    return tsRestHandler(aiContract.suggestPriority, async ({ body }) => {
      const data = await this.aiService.suggestPriority(
        body.title,
        body.description,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Breakdown issue ────────────────────────────────────────────────────────

  @TsRestHandler(aiContract.breakdownIssue)
  breakdownIssue() {
    return tsRestHandler(aiContract.breakdownIssue, async ({ body }) => {
      const data = await this.aiService.breakdownIssue(body.issueId);
      return { status: 200 as const, body: data };
    });
  }
}
