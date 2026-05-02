import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { ModulesFeatureService } from "./modules-feature.service";
import { ActivityService } from "../common/services/activity.service";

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
  projects: Symbol("projects"),
  projectModules: Symbol("projectModules"),
  moduleIssues: Symbol("moduleIssues"),
  issues: Symbol("issues"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn(() => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
  inArray: jest.fn(() => ({ type: "inArray" })),
}));

// ── Mock issues.service ───────────────────────────────────────────────────────

jest.mock("../issues/issues.service", () => ({
  serializeIssue: jest.fn((i) => ({ ...i, sequenceNumber: 1 })),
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
  chain["innerJoin"] = jest.fn().mockReturnValue(chain);
  return chain;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const NOW = new Date("2026-01-01T00:00:00.000Z");

const FAKE_WS = { id: "ws-1" };
const FAKE_PROJECT = { id: "proj-1", workspaceId: "ws-1" };

function fakeModule(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "mod-1",
    projectId: "proj-1",
    name: "Auth Feature",
    description: null,
    status: "backlog" as const,
    startDate: null,
    targetDate: null,
    createdAt: NOW,
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("ModulesFeatureService", () => {
  let service: ModulesFeatureService;
  let activityService: ActivityService;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mockDb: (typeof import("@planr/db"))["db"];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ModulesFeatureService,
        {
          provide: ActivityService,
          useValue: { record: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get(ModulesFeatureService);
    activityService = module.get(ActivityService);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
  });

  afterEach(() => jest.clearAllMocks());

  // ── list ──────────────────────────────────────────────────────────────────

  describe("list", () => {
    it("returns serialized modules", async () => {
      const mod = fakeModule();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([mod]));

      const result = await service.list("my-ws", "proj-1");

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: "mod-1",
        name: "Auth Feature",
        status: "backlog",
      });
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(service.list("bad-ws", "proj-1")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("throws NotFoundException if project not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      await expect(service.list("my-ws", "proj-1")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe("create", () => {
    it("creates module and records activity", async () => {
      const mod = fakeModule();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));

      const txMock = {
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([mod]),
          }),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));

      const result = await service.create(
        "my-ws",
        "proj-1",
        { name: "Auth Feature" },
        "user-1",
      );

      expect(result.id).toBe("mod-1");
      expect(activityService.record).toHaveBeenCalledTimes(1);
    });

    it("serializes dates as ISO strings", async () => {
      const mod = fakeModule({
        startDate: new Date("2026-03-01T00:00:00.000Z"),
        targetDate: new Date("2026-03-31T00:00:00.000Z"),
      });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));

      const txMock = {
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([mod]),
          }),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));

      const result = await service.create(
        "my-ws",
        "proj-1",
        {
          name: "Auth Feature",
          startDate: "2026-03-01T00:00:00.000Z",
          targetDate: "2026-03-31T00:00:00.000Z",
        },
        "user-1",
      );

      expect(result.startDate).toBe("2026-03-01T00:00:00.000Z");
      expect(result.targetDate).toBe("2026-03-31T00:00:00.000Z");
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.create("bad-ws", "proj-1", { name: "Auth" }, "user-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── get ───────────────────────────────────────────────────────────────────

  describe("get", () => {
    it("returns module by id", async () => {
      const mod = fakeModule();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([mod]));

      const result = await service.get("my-ws", "proj-1", "mod-1");

      expect(result).toMatchObject({ id: "mod-1" });
    });

    it("throws NotFoundException if module not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(service.get("my-ws", "proj-1", "bad-id")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe("update", () => {
    it("updates module and records activity", async () => {
      const mod = fakeModule();
      const updated = fakeModule({ name: "Auth v2", status: "in_progress" });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([mod]));

      const txMock = {
        update: jest.fn().mockReturnValue({
          set: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              returning: jest.fn().mockResolvedValue([updated]),
            }),
          }),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));

      const result = await service.update(
        "my-ws",
        "proj-1",
        "mod-1",
        { name: "Auth v2", status: "in_progress" },
        "user-1",
      );

      expect(result.name).toBe("Auth v2");
      expect(result.status).toBe("in_progress");
      expect(activityService.record).toHaveBeenCalledTimes(1);
    });

    it("throws NotFoundException if module not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.update("my-ws", "proj-1", "bad-id", { name: "x" }, "user-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe("delete", () => {
    it("deletes module and records activity", async () => {
      const mod = fakeModule();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([mod]));

      const txMock = {
        delete: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));
      jest.spyOn(activityService, "record").mockResolvedValue(undefined);

      await expect(
        service.delete("my-ws", "proj-1", "mod-1", "user-1"),
      ).resolves.toBeUndefined();
    });

    it("throws NotFoundException if module not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.delete("my-ws", "proj-1", "bad-id", "user-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── listIssues ────────────────────────────────────────────────────────────

  describe("listIssues", () => {
    it("returns serialized issues for a module", async () => {
      const fakeIssue = {
        id: "issue-1",
        workspaceId: "ws-1",
        projectId: "proj-1",
        sequenceId: "PLN-1",
        title: "Fix bug",
        description: null,
        stateId: null,
        priority: "medium" as const,
        assigneeId: null,
        createdBy: "user-1",
        parentId: null,
        dueDate: null,
        completedAt: null,
        estimate: null,
        createdAt: NOW,
        updatedAt: NOW,
      };
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeModule()]));

      const joinChain = makeChain([{ issue: fakeIssue }]);
      (mockDb.select as jest.Mock).mockReturnValueOnce(joinChain);

      const result = await service.listIssues("my-ws", "proj-1", "mod-1");

      expect(result).toHaveLength(1);
    });

    it("throws NotFoundException if module not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.listIssues("my-ws", "proj-1", "bad-id"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── addIssues ─────────────────────────────────────────────────────────────

  describe("addIssues", () => {
    it("adds valid issues not already in module", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeModule()]))
        .mockReturnValueOnce(makeChain([{ id: "issue-1" }]))
        .mockReturnValueOnce(makeChain([])); // no existing links

      const txMock = {
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));
      jest.spyOn(activityService, "record").mockResolvedValue(undefined);

      const result = await service.addIssues(
        "my-ws",
        "proj-1",
        "mod-1",
        ["issue-1"],
        "user-1",
      );

      expect(result.added).toBe(1);
    });

    it("skips issues already linked to the module", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeModule()]))
        .mockReturnValueOnce(makeChain([{ id: "issue-1" }]))
        .mockReturnValueOnce(makeChain([{ issueId: "issue-1" }])); // already linked

      const result = await service.addIssues(
        "my-ws",
        "proj-1",
        "mod-1",
        ["issue-1"],
        "user-1",
      );

      expect(result.added).toBe(0);
      expect(mockDb.transaction).not.toHaveBeenCalled();
    });

    it("returns 0 if no issues are valid for the project", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeModule()]))
        .mockReturnValueOnce(makeChain([]));

      const result = await service.addIssues(
        "my-ws",
        "proj-1",
        "mod-1",
        ["invalid-id"],
        "user-1",
      );

      expect(result.added).toBe(0);
    });
  });

  // ── removeIssue ───────────────────────────────────────────────────────────

  describe("removeIssue", () => {
    it("removes issue from module", async () => {
      const link = { moduleId: "mod-1", issueId: "issue-1" };
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeModule()]))
        .mockReturnValueOnce(makeChain([link]));

      const txMock = {
        delete: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));
      jest.spyOn(activityService, "record").mockResolvedValue(undefined);

      await expect(
        service.removeIssue("my-ws", "proj-1", "mod-1", "issue-1", "user-1"),
      ).resolves.toBeUndefined();
    });

    it("throws NotFoundException if issue not in module", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeModule()]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.removeIssue("my-ws", "proj-1", "mod-1", "issue-1", "user-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
