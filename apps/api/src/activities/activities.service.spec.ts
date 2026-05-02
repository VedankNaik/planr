import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { ActivitiesService } from "./activities.service";

// ── Mock @planr/db ────────────────────────────────────────────────────────────

jest.mock("@planr/db", () => ({
  db: {
    select: jest.fn(),
  },
  workspaces: Symbol("workspaces"),
  projects: Symbol("projects"),
  issues: Symbol("issues"),
  activities: Symbol("activities"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn(() => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
  desc: jest.fn(() => ({ type: "desc" })),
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
  chain["where"] = jest.fn().mockReturnValue(chain);
  chain["limit"] = jest.fn().mockReturnValue(chain);
  chain["offset"] = jest.fn().mockReturnValue(chain);
  chain["from"] = jest.fn().mockReturnValue(chain);
  chain["orderBy"] = jest.fn().mockReturnValue(chain);
  chain["select"] = jest.fn().mockReturnValue(chain);
  return chain;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const NOW = new Date("2026-01-01T00:00:00.000Z");

const FAKE_WS = { id: "ws-1" };
const FAKE_PROJECT = { id: "proj-1" };
const FAKE_ISSUE = { id: "issue-1" };

function fakeActivity(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "act-1",
    workspaceId: "ws-1",
    projectId: "proj-1",
    issueId: "issue-1",
    actorId: "user-1",
    verb: "issue.created",
    objectType: "issue",
    objectId: "issue-1",
    oldValue: null,
    newValue: null,
    metadata: null,
    createdAt: NOW,
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("ActivitiesService", () => {
  let service: ActivitiesService;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mockDb: (typeof import("@planr/db"))["db"];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ActivitiesService],
    }).compile();

    service = module.get(ActivitiesService);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
  });

  afterEach(() => jest.clearAllMocks());

  // ── listByIssue ───────────────────────────────────────────────────────────

  describe("listByIssue", () => {
    it("returns serialized activities for an issue", async () => {
      const activity = fakeActivity();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([activity]));

      const result = await service.listByIssue("my-ws", "proj-1", "issue-1", {
        page: 1,
        pageSize: 20,
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: "act-1",
        workspaceId: "ws-1",
        projectId: "proj-1",
        issueId: "issue-1",
        verb: "issue.created",
        createdAt: NOW.toISOString(),
      });
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.listByIssue("bad-ws", "proj-1", "issue-1", {
          page: 1,
          pageSize: 20,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws NotFoundException if project not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.listByIssue("my-ws", "bad-proj", "issue-1", {
          page: 1,
          pageSize: 20,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws NotFoundException if issue not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.listByIssue("my-ws", "proj-1", "bad-issue", {
          page: 1,
          pageSize: 20,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it("uses page/pageSize for offset calculation", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([]));

      const result = await service.listByIssue("my-ws", "proj-1", "issue-1", {
        page: 3,
        pageSize: 10,
      });

      expect(result).toEqual([]);
    });

    it("serializes null oldValue/newValue correctly", async () => {
      const activity = fakeActivity({ oldValue: null, newValue: null });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([FAKE_ISSUE]))
        .mockReturnValueOnce(makeChain([activity]));

      const result = await service.listByIssue("my-ws", "proj-1", "issue-1", {
        page: 1,
        pageSize: 20,
      });

      expect(result[0]!.oldValue).toBeNull();
      expect(result[0]!.newValue).toBeNull();
    });
  });

  // ── listByProject ─────────────────────────────────────────────────────────

  describe("listByProject", () => {
    it("returns serialized activities for a project", async () => {
      const activity = fakeActivity({ issueId: null });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([activity]));

      const result = await service.listByProject("my-ws", "proj-1", {
        page: 1,
        pageSize: 20,
      });

      expect(result).toHaveLength(1);
      expect(result[0]!.issueId).toBeNull();
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.listByProject("bad-ws", "proj-1", { page: 1, pageSize: 20 }),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws NotFoundException if project not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.listByProject("my-ws", "bad-proj", { page: 1, pageSize: 20 }),
      ).rejects.toThrow(NotFoundException);
    });

    it("returns empty array when no activities exist", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      const result = await service.listByProject("my-ws", "proj-1", {
        page: 1,
        pageSize: 20,
      });

      expect(result).toEqual([]);
    });
  });
});
