import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { getLoggerToken } from "nestjs-pino";
import { AiService } from "./ai.service";
import { AppConfigService } from "../config/app-config.service";

// ── Mock @planr/db ────────────────────────────────────────────────────────────

jest.mock("@planr/db", () => ({
  db: {
    select: jest.fn(),
  },
  issues: Symbol("issues"),
  projects: Symbol("projects"),
  labels: Symbol("labels"),
  comments: Symbol("comments"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn(() => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
}));

// ── Mock @anthropic-ai/sdk ────────────────────────────────────────────────────

const mockCreate = jest.fn();

jest.mock("@anthropic-ai/sdk", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  })),
}));

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeChain(rows: unknown) {
  const chain: Record<string, jest.Mock> = {};
  const resolve = () => Promise.resolve(rows);
  chain["then"] = jest
    .fn()
    .mockImplementation((onFulfilled: (v: unknown) => unknown) =>
      resolve().then(onFulfilled),
    );
  chain["limit"] = jest.fn().mockReturnValue(chain);
  chain["from"] = jest.fn().mockReturnValue(chain);
  chain["where"] = jest.fn().mockReturnValue(chain);
  return chain;
}

/** Build a fake Claude API response with a single text block. */
function fakeClaudeResponse(text: string) {
  return {
    content: [{ type: "text", text }],
    usage: {
      input_tokens: 10,
      output_tokens: 5,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 0,
    },
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("AiService", () => {
  let service: AiService;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mockDb: (typeof import("@planr/db"))["db"];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        {
          provide: getLoggerToken(AiService.name),
          useValue: {
            warn: jest.fn(),
            info: jest.fn(),
            error: jest.fn(),
            debug: jest.fn(),
          },
        },
        {
          provide: AppConfigService,
          useValue: { anthropicApiKey: "test-key" },
        },
      ],
    }).compile();

    service = module.get(AiService);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
  });

  afterEach(() => jest.clearAllMocks());

  // ── constructor / guard ────────────────────────────────────────────────────

  describe("when ANTHROPIC_API_KEY is missing", () => {
    it("throws ServiceUnavailableException on any AI call", async () => {
      const module = await Test.createTestingModule({
        providers: [
          AiService,
          {
            provide: getLoggerToken(AiService.name),
            useValue: {
              warn: jest.fn(),
              info: jest.fn(),
              error: jest.fn(),
              debug: jest.fn(),
            },
          },
          {
            provide: AppConfigService,
            useValue: { anthropicApiKey: undefined },
          },
        ],
      }).compile();

      const svc = module.get(AiService);
      await expect(svc.suggestPriority("Test title")).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });

  // ── suggestPriority ────────────────────────────────────────────────────────

  describe("suggestPriority", () => {
    it("returns parsed priority and reasoning", async () => {
      const payload = { priority: "high", reasoning: "Affects all users." };
      mockCreate.mockResolvedValue(fakeClaudeResponse(JSON.stringify(payload)));

      const result = await service.suggestPriority("Login page broken");

      expect(result.priority).toBe("high");
      expect(result.reasoning).toBe("Affects all users.");
      expect(mockCreate).toHaveBeenCalledTimes(1);
    });

    it("includes description in prompt when provided", async () => {
      const payload = { priority: "medium", reasoning: "Cosmetic only." };
      mockCreate.mockResolvedValue(fakeClaudeResponse(JSON.stringify(payload)));

      await service.suggestPriority(
        "Button misaligned",
        "On the settings page.",
      );

      const call = mockCreate.mock.calls[0][0];
      expect(call.messages[0].content).toContain("Button misaligned");
      expect(call.messages[0].content).toContain("On the settings page.");
    });

    it("strips markdown code fences from response (defensive)", async () => {
      const payload = { priority: "low", reasoning: "Minor issue." };
      mockCreate.mockResolvedValue(
        fakeClaudeResponse("```json\n" + JSON.stringify(payload) + "\n```"),
      );

      const result = await service.suggestPriority("Minor thing");
      expect(result.priority).toBe("low");
    });
  });

  // ── generateIssue ──────────────────────────────────────────────────────────

  describe("generateIssue", () => {
    const fakeProject = { name: "Planr", description: "Project management" };
    const fakeLabels = [{ name: "bug" }, { name: "frontend" }];

    it("returns parsed issue fields", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([fakeProject])) // project query
        .mockReturnValueOnce(makeChain(fakeLabels)); // labels query

      const payload = {
        title: "Fix login bug",
        description: "Users cannot log in with SSO.",
        priority: "urgent",
        labelSuggestions: ["bug"],
      };
      mockCreate.mockResolvedValue(fakeClaudeResponse(JSON.stringify(payload)));

      const result = await service.generateIssue("Fix SSO login", "proj-1");

      expect(result.title).toBe("Fix login bug");
      expect(result.priority).toBe("urgent");
      expect(result.labelSuggestions).toEqual(["bug"]);
    });

    it("throws NotFoundException when project not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.generateIssue("Fix something", "nonexistent"),
      ).rejects.toThrow(NotFoundException);
    });

    it("includes available labels in the prompt", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([fakeProject]))
        .mockReturnValueOnce(makeChain(fakeLabels));

      const payload = {
        title: "t",
        description: "d",
        priority: "none",
        labelSuggestions: [],
      };
      mockCreate.mockResolvedValue(fakeClaudeResponse(JSON.stringify(payload)));

      await service.generateIssue("something", "proj-1");

      const call = mockCreate.mock.calls[0][0];
      expect(call.messages[0].content).toContain("bug");
      expect(call.messages[0].content).toContain("frontend");
    });
  });

  // ── summarizeIssue ─────────────────────────────────────────────────────────

  describe("summarizeIssue", () => {
    const fakeIssue = {
      title: "DB migration fails",
      description: "Migration 0042 breaks on prod.",
      priority: "urgent",
    };

    it("returns summary and keyPoints", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([fakeIssue])) // issue query
        .mockReturnValueOnce(makeChain([])); // comments query (empty)

      const payload = {
        summary: "Migration 0042 breaks prod deployments.",
        keyPoints: ["Roll back migration", "Fix FK constraint", "Re-deploy"],
      };
      mockCreate.mockResolvedValue(fakeClaudeResponse(JSON.stringify(payload)));

      const result = await service.summarizeIssue("issue-1");

      expect(result.summary).toContain("Migration");
      expect(result.keyPoints).toHaveLength(3);
    });

    it("throws NotFoundException when issue not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(service.summarizeIssue("bad-id")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("includes comment text stripped of HTML", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([fakeIssue]))
        .mockReturnValueOnce(
          makeChain([{ content: "<p>This is a <b>comment</b></p>" }]),
        );

      const payload = {
        summary: "Summary with comment context.",
        keyPoints: ["Point A"],
      };
      mockCreate.mockResolvedValue(fakeClaudeResponse(JSON.stringify(payload)));

      await service.summarizeIssue("issue-1");

      const call = mockCreate.mock.calls[0][0];
      // HTML stripped — raw tags must not appear in the prompt
      expect(call.messages[0].content).not.toContain("<p>");
      expect(call.messages[0].content).not.toContain("<b>");
      // Plain text content should be present
      expect(call.messages[0].content).toContain("comment");
    });
  });

  // ── breakdownIssue ─────────────────────────────────────────────────────────

  describe("breakdownIssue", () => {
    const fakeIssue = {
      title: "Implement auth flow",
      description: "Full OAuth2 with Google and GitHub.",
    };

    it("returns parsed sub-tasks array", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([fakeIssue]));

      const payload = {
        subTasks: [
          {
            title: "Setup OAuth provider",
            description: "Register app with Google.",
          },
          {
            title: "Implement callback handler",
            description: "Handle OAuth redirect.",
          },
        ],
      };
      mockCreate.mockResolvedValue(fakeClaudeResponse(JSON.stringify(payload)));

      const result = await service.breakdownIssue("issue-1");

      expect(result.subTasks).toHaveLength(2);
      expect(result.subTasks[0]!.title).toBe("Setup OAuth provider");
    });

    it("throws NotFoundException when issue not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(service.breakdownIssue("bad-id")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── prompt caching config ──────────────────────────────────────────────────

  describe("Claude API call config", () => {
    it("uses claude-opus-4-6 with adaptive thinking and effort low", async () => {
      const payload = { priority: "none", reasoning: "Fine." };
      mockCreate.mockResolvedValue(fakeClaudeResponse(JSON.stringify(payload)));

      await service.suggestPriority("Test");

      const call = mockCreate.mock.calls[0][0];
      expect(call.model).toBe("claude-opus-4-6");
      expect(call.thinking).toEqual({ type: "adaptive" });
      expect(call.output_config).toEqual({ effort: "low" });
      expect(call.cache_control).toEqual({ type: "ephemeral" });
    });
  });
});
