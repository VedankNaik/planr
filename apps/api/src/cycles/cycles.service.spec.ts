import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { CyclesService } from "./cycles.service";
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
  cycles: Symbol("cycles"),
  cycleIssues: Symbol("cycleIssues"),
  issues: Symbol("issues"),
  states: Symbol("states"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn(() => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
  inArray: jest.fn(() => ({ type: "inArray" })),
  count: jest.fn(() => ({ type: "count" })),
  sql: jest.fn(() => ({ type: "sql" })),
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
  chain["leftJoin"] = jest.fn().mockReturnValue(chain);
  chain["innerJoin"] = jest.fn().mockReturnValue(chain);
  return chain;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const NOW = new Date("2026-01-01T00:00:00.000Z");

const FAKE_WS = { id: "ws-1" };
const FAKE_PROJECT = { id: "proj-1", workspaceId: "ws-1" };

function fakeCycle(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "cycle-1",
    projectId: "proj-1",
    name: "Sprint 1",
    description: null,
    status: "draft" as const,
    startDate: null,
    endDate: null,
    createdAt: NOW,
    ...overrides,
  };
}

const PROGRESS_ZERO = [{ total: 0, completed: 0 }];
const PROGRESS_HALF = [{ total: 4, completed: 2 }];

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("CyclesService", () => {
  let service: CyclesService;
  let activityService: ActivityService;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mockDb: (typeof import("@planr/db"))["db"];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CyclesService,
        {
          provide: ActivityService,
          useValue: { record: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get(CyclesService);
    activityService = module.get(ActivityService);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
  });

  afterEach(() => jest.clearAllMocks());

  // ── list ──────────────────────────────────────────────────────────────────

  describe("list", () => {
    it("returns serialized cycles with progress 0 when no issues", async () => {
      const cycle = fakeCycle();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS])) // resolveWorkspace
        .mockReturnValueOnce(makeChain([FAKE_PROJECT])) // resolveProject
        .mockReturnValueOnce(makeChain([cycle])) // list cycles
        .mockReturnValueOnce(makeChain(PROGRESS_ZERO)); // computeProgress

      const result = await service.list("my-ws", "proj-1");

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: "cycle-1",
        name: "Sprint 1",
        status: "draft",
        progress: 0,
      });
    });

    it("computes progress as percentage of completed issues", async () => {
      const cycle = fakeCycle();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([cycle]))
        .mockReturnValueOnce(makeChain(PROGRESS_HALF));

      const result = await service.list("my-ws", "proj-1");

      expect(result[0]?.progress).toBe(50);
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
    it("creates cycle and records activity", async () => {
      const cycle = fakeCycle();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));

      const txMock = {
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([cycle]),
          }),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));

      const result = await service.create(
        "my-ws",
        "proj-1",
        { name: "Sprint 1" },
        "user-1",
      );

      expect(result.id).toBe("cycle-1");
      expect(result.progress).toBe(0);
      expect(activityService.record).toHaveBeenCalledTimes(1);
    });

    it("sets startDate and endDate when provided", async () => {
      const cycle = fakeCycle({
        startDate: new Date("2026-02-01T00:00:00.000Z"),
        endDate: new Date("2026-02-14T00:00:00.000Z"),
      });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));

      const txMock = {
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([cycle]),
          }),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));

      const result = await service.create(
        "my-ws",
        "proj-1",
        {
          name: "Sprint 1",
          startDate: "2026-02-01T00:00:00.000Z",
          endDate: "2026-02-14T00:00:00.000Z",
        },
        "user-1",
      );

      expect(result.startDate).toBe("2026-02-01T00:00:00.000Z");
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.create("bad-ws", "proj-1", { name: "Sprint 1" }, "user-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── get ───────────────────────────────────────────────────────────────────

  describe("get", () => {
    it("returns cycle with computed progress", async () => {
      const cycle = fakeCycle();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([cycle]))
        .mockReturnValueOnce(makeChain(PROGRESS_ZERO));

      const result = await service.get("my-ws", "proj-1", "cycle-1");

      expect(result).toMatchObject({ id: "cycle-1", progress: 0 });
    });

    it("throws NotFoundException if cycle not found", async () => {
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
    it("updates cycle name and records activity", async () => {
      const cycle = fakeCycle();
      const updated = fakeCycle({ name: "Sprint 2" });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([cycle]));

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
      (mockDb.select as jest.Mock).mockReturnValueOnce(
        makeChain(PROGRESS_ZERO),
      );

      const result = await service.update(
        "my-ws",
        "proj-1",
        "cycle-1",
        { name: "Sprint 2" },
        "user-1",
      );

      expect(result.name).toBe("Sprint 2");
      expect(activityService.record).toHaveBeenCalledTimes(1);
    });

    it("throws NotFoundException if cycle not found", async () => {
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
    it("deletes cycle and records activity", async () => {
      const cycle = fakeCycle();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([cycle]));

      const txMock = {
        delete: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));
      jest.spyOn(activityService, "record").mockResolvedValue(undefined);

      await expect(
        service.delete("my-ws", "proj-1", "cycle-1", "user-1"),
      ).resolves.toBeUndefined();
    });

    it("throws NotFoundException if cycle not found", async () => {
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
    it("returns serialized issues for a cycle", async () => {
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
        .mockReturnValueOnce(makeChain([fakeCycle()]));

      // listIssues query
      const joinChain = makeChain([{ issue: fakeIssue }]);
      (mockDb.select as jest.Mock).mockReturnValueOnce(joinChain);

      const result = await service.listIssues("my-ws", "proj-1", "cycle-1");

      expect(result).toHaveLength(1);
    });

    it("throws NotFoundException if cycle not found", async () => {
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
    it("adds valid issues not already in cycle", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeCycle()])) // resolveCycle
        .mockReturnValueOnce(makeChain([{ id: "issue-1" }, { id: "issue-2" }])) // validate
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
        "cycle-1",
        ["issue-1", "issue-2"],
        "user-1",
      );

      expect(result.added).toBe(2);
    });

    it("skips issues already linked to the cycle", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeCycle()]))
        .mockReturnValueOnce(makeChain([{ id: "issue-1" }]))
        .mockReturnValueOnce(makeChain([{ issueId: "issue-1" }])); // already linked

      const result = await service.addIssues(
        "my-ws",
        "proj-1",
        "cycle-1",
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
        .mockReturnValueOnce(makeChain([fakeCycle()]))
        .mockReturnValueOnce(makeChain([])); // no valid issues

      const result = await service.addIssues(
        "my-ws",
        "proj-1",
        "cycle-1",
        ["invalid-id"],
        "user-1",
      );

      expect(result.added).toBe(0);
    });
  });

  // ── removeIssue ───────────────────────────────────────────────────────────

  describe("removeIssue", () => {
    it("removes issue from cycle", async () => {
      const link = { cycleId: "cycle-1", issueId: "issue-1" };
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeCycle()]))
        .mockReturnValueOnce(makeChain([link]));

      const txMock = {
        delete: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (mockDb.transaction as jest.Mock).mockImplementation((fn) => fn(txMock));
      jest.spyOn(activityService, "record").mockResolvedValue(undefined);

      await expect(
        service.removeIssue("my-ws", "proj-1", "cycle-1", "issue-1", "user-1"),
      ).resolves.toBeUndefined();
    });

    it("throws NotFoundException if issue not in cycle", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeCycle()]))
        .mockReturnValueOnce(makeChain([])); // link not found

      await expect(
        service.removeIssue("my-ws", "proj-1", "cycle-1", "issue-1", "user-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
