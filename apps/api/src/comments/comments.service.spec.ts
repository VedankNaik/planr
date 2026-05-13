import { Test, TestingModule } from "@nestjs/testing";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { getQueueToken } from "@nestjs/bullmq";
import { CommentsService } from "./comments.service";
import { ActivityService } from "../common/services/activity.service";
import { QUEUE_NAMES } from "../queue/queue.constants";

// ── Mock @planr/db ────────────────────────────────────────────────────────────

jest.mock("@planr/db", () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    transaction: jest.fn(),
  },
  workspaces: Symbol("workspaces"),
  issues: Symbol("issues"),
  comments: Symbol("comments"),
  workspaceMembers: Symbol("workspaceMembers"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn(() => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
  asc: jest.fn(() => ({ type: "asc" })),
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
  chain["returning"] = jest.fn().mockResolvedValue(rows);
  chain["values"] = jest.fn().mockReturnValue(chain);
  chain["set"] = jest.fn().mockReturnValue(chain);
  chain["where"] = jest.fn().mockReturnValue(chain);
  chain["limit"] = jest.fn().mockReturnValue(chain);
  chain["from"] = jest.fn().mockReturnValue(chain);
  chain["orderBy"] = jest.fn().mockReturnValue(chain);
  return chain;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const NOW = new Date("2026-01-01T00:00:00.000Z");

const FAKE_WS = { id: "ws-1" };
const FAKE_ISSUE = { id: "issue-1", workspaceId: "ws-1", projectId: "proj-1" };

function fakeComment(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "comment-1",
    issueId: "issue-1",
    userId: "user-1",
    content: "Hello world",
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("CommentsService", () => {
  let service: CommentsService;
  let activityService: ActivityService;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mockDb: (typeof import("@planr/db"))["db"];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        {
          provide: ActivityService,
          useValue: { record: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: getQueueToken(QUEUE_NAMES.NOTIFICATIONS),
          useValue: { add: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get(CommentsService);
    activityService = module.get(ActivityService);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
  });

  afterEach(() => jest.clearAllMocks());

  // ── list ──────────────────────────────────────────────────────────────────

  describe("list", () => {
    it("returns serialized comments for an issue", async () => {
      const comment = fakeComment();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS])) // resolveWorkspace
        .mockReturnValueOnce(makeChain([FAKE_ISSUE])) // resolveIssue
        .mockReturnValueOnce(makeChain([comment])); // list query

      const result = await service.list("my-ws", "proj-1", "issue-1");

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: "comment-1",
        issueId: "issue-1",
        userId: "user-1",
        content: "Hello world",
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      });
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(service.list("bad-ws", "proj-1", "issue-1")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("throws NotFoundException if issue not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([])); // issue not found

      await expect(service.list("my-ws", "proj-1", "issue-1")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe("create", () => {
    it("creates comment and records activity", async () => {
      const comment = fakeComment();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]));

      const txMock = {
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([comment]),
          }),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));

      const result = await service.create(
        "my-ws",
        "proj-1",
        "issue-1",
        { content: "Hello world" },
        "user-1",
      );

      expect(result.id).toBe("comment-1");
      expect(activityService.record).toHaveBeenCalledTimes(1);
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.create(
          "bad-ws",
          "proj-1",
          "issue-1",
          { content: "hi" },
          "user-1",
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe("update", () => {
    it("updates comment if caller is owner", async () => {
      const comment = fakeComment();
      const updated = fakeComment({ content: "Updated" });

      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([comment])); // resolveComment

      (mockDb.update as jest.Mock).mockReturnValue(makeChain([updated]));

      const result = await service.update(
        "my-ws",
        "proj-1",
        "issue-1",
        "comment-1",
        { content: "Updated" },
        "user-1",
      );

      expect(result.content).toBe("Updated");
    });

    it("throws ForbiddenException if caller is not comment owner", async () => {
      const comment = fakeComment({ userId: "other-user" });

      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([comment]));

      await expect(
        service.update(
          "my-ws",
          "proj-1",
          "issue-1",
          "comment-1",
          { content: "Hacked" },
          "user-1",
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it("throws NotFoundException if comment not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.update(
          "my-ws",
          "proj-1",
          "issue-1",
          "bad-id",
          { content: "x" },
          "user-1",
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe("delete", () => {
    it("allows comment owner to delete", async () => {
      const comment = fakeComment({ userId: "user-1" });

      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([comment])) // resolveComment
        .mockReturnValueOnce(makeChain([{ role: "member" }])); // member role

      const txMock = {
        delete: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));
      // activityService.record is called inside the tx via the real service
      // but txMock doesn't have insert — mock activityService directly
      jest.spyOn(activityService, "record").mockResolvedValue(undefined);

      await expect(
        service.delete("my-ws", "proj-1", "issue-1", "comment-1", "user-1"),
      ).resolves.toBeUndefined();
    });

    it("allows workspace admin to delete any comment", async () => {
      const comment = fakeComment({ userId: "other-user" });

      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([comment]))
        .mockReturnValueOnce(makeChain([{ role: "admin" }]));

      const txMock = {
        delete: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));
      jest.spyOn(activityService, "record").mockResolvedValue(undefined);

      await expect(
        service.delete("my-ws", "proj-1", "issue-1", "comment-1", "user-1"),
      ).resolves.toBeUndefined();
    });

    it("throws ForbiddenException if member tries to delete another user's comment", async () => {
      const comment = fakeComment({ userId: "other-user" });

      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([comment]))
        .mockReturnValueOnce(makeChain([{ role: "member" }]));

      await expect(
        service.delete("my-ws", "proj-1", "issue-1", "comment-1", "user-1"),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ── @mention parsing ──────────────────────────────────────────────────────

  describe("mention parsing (via create)", () => {
    it("parses user IDs from mention HTML without error", async () => {
      const content =
        '<mention data-user-id="user-abc">@Alice</mention> and ' +
        '<mention data-user-id="user-xyz">@Bob</mention>';
      const comment = fakeComment({ content });

      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]));

      const txMock = {
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([comment]),
          }),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));

      const result = await service.create(
        "my-ws",
        "proj-1",
        "issue-1",
        { content },
        "user-1",
      );

      // Comment created successfully — mention parsing is a side effect
      expect(result.content).toBe(content);
    });
  });
});
