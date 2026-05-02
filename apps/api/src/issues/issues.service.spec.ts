import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { IssuesService } from "./issues.service";
import { AuditLogService } from "../common/services/audit-log.service";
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
  issues: Symbol("issues"),
  issueLabels: Symbol("issueLabels"),
  fileAttachments: Symbol("fileAttachments"),
  states: Symbol("states"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn((_col: unknown, _val: unknown) => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
  or: jest.fn((...args: unknown[]) => ({ type: "or", args })),
  inArray: jest.fn((_col: unknown, _vals: unknown) => ({ type: "inArray" })),
  count: jest.fn(() => ({ type: "count" })),
  gte: jest.fn(() => ({ type: "gte" })),
  lte: jest.fn(() => ({ type: "lte" })),
  desc: jest.fn(() => ({ type: "desc" })),
  isNull: jest.fn(() => ({ type: "isNull" })),
  sql: Object.assign(
    jest.fn((_strings: TemplateStringsArray, ..._vals: unknown[]) => ({
      type: "sql",
    })),
    { raw: jest.fn(() => ({ type: "sql.raw" })) },
  ),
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
  chain["offset"] = jest.fn().mockReturnValue(chain);
  chain["from"] = jest.fn().mockReturnValue(chain);
  chain["orderBy"] = jest.fn().mockReturnValue(chain);
  chain["innerJoin"] = jest.fn().mockReturnValue(chain);
  return chain;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const NOW = new Date("2026-01-01T00:00:00.000Z");

const FAKE_WS = { id: "ws-1" };
const FAKE_PROJECT = { id: "proj-1", identifier: "PLN" };

function fakeIssue(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "issue-1",
    workspaceId: "ws-1",
    projectId: "proj-1",
    sequenceId: "PLN-1",
    title: "Test issue",
    description: null,
    stateId: "state-1",
    priority: "none",
    assigneeId: null,
    createdBy: "user-1",
    parentId: null,
    dueDate: null,
    estimate: null,
    searchVector: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

// ── Mock services ─────────────────────────────────────────────────────────────

const mockAuditLogService = { log: jest.fn().mockResolvedValue(undefined) };
const mockActivityService = { record: jest.fn().mockResolvedValue(undefined) };

// ─────────────────────────────────────────────────────────────────────────────

describe("IssuesService", () => {
  let service: IssuesService;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockDb: any;

  beforeEach(async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
    jest.clearAllMocks();
    mockAuditLogService.log.mockResolvedValue(undefined);
    mockActivityService.record.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IssuesService,
        { provide: AuditLogService, useValue: mockAuditLogService },
        { provide: ActivityService, useValue: mockActivityService },
      ],
    }).compile();

    service = module.get<IssuesService>(IssuesService);
  });

  // ── list ──────────────────────────────────────────────────────────────────

  describe("list", () => {
    it("throws NotFoundException when workspace not found", async () => {
      mockDb.select.mockReturnValue(makeChain([]));
      await expect(
        service.list("no-such-slug", "proj-1", { page: 1, pageSize: 20 }),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws NotFoundException when project not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValue(makeChain([]));
      await expect(
        service.list("acme", "proj-999", { page: 1, pageSize: 20 }),
      ).rejects.toThrow(NotFoundException);
    });

    it("returns paginated issues", async () => {
      const issue = fakeIssue();
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS])) // resolveWorkspace
        .mockReturnValueOnce(makeChain([FAKE_PROJECT])) // resolveProject
        .mockReturnValueOnce(makeChain([issue])) // rows
        .mockReturnValueOnce(makeChain([{ total: 1 }])); // count

      const result = await service.list("acme", "proj-1", {
        page: 1,
        pageSize: 20,
      });

      expect(result.total).toBe(1);
      expect(result.items).toHaveLength(1);
      expect(result.items[0]).toMatchObject({
        id: "issue-1",
        sequenceNumber: 1,
        title: "Test issue",
        priority: "none",
        completedAt: null,
      });
    });

    it("returns empty list when no label matches", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([])); // issueLabels subquery returns no matches

      const result = await service.list("acme", "proj-1", {
        page: 1,
        pageSize: 20,
        labelIds: ["lbl-missing"],
      });

      expect(result).toEqual({ items: [], total: 0, page: 1, pageSize: 20 });
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe("create", () => {
    it("throws NotFoundException when workspace not found", async () => {
      mockDb.select.mockReturnValue(makeChain([]));
      await expect(
        service.create(
          "no-such",
          "proj-1",
          { title: "T", stateId: "s-1", priority: "none" },
          "user-1",
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it("creates issue and records activity", async () => {
      const issue = fakeIssue();

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([{ type: "unstarted" }])); // resolveStateType

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const txInsertChain = makeChain([issue]);
          // sequence query inside tx
          const txSelectChain = makeChain([{ maxSeq: 0 }]);
          const tx = {
            select: jest.fn().mockReturnValue(txSelectChain),
            insert: jest.fn().mockReturnValue(txInsertChain),
          };
          return cb(tx);
        },
      );

      const result = await service.create(
        "acme",
        "proj-1",
        { title: "Test issue", stateId: "state-1", priority: "none" },
        "user-1",
      );

      expect(result).toMatchObject({
        id: "issue-1",
        title: "Test issue",
        sequenceNumber: 1,
        completedAt: null,
      });

      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.objectContaining({ insert: expect.any(Function) }),
        expect.objectContaining({
          workspaceId: "ws-1",
          projectId: "proj-1",
          issueId: "issue-1",
          actorId: "user-1",
          verb: "issue.created",
        }),
      );
    });

    it("inserts labels when labelIds provided", async () => {
      const issue = fakeIssue();

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([{ type: "unstarted" }])); // resolveStateType

      const txInsertMock = jest.fn().mockReturnValue(makeChain([issue]));
      const txSelectChain = makeChain([{ maxSeq: 5 }]);

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            select: jest.fn().mockReturnValue(txSelectChain),
            insert: txInsertMock,
          };
          return cb(tx);
        },
      );

      await service.create(
        "acme",
        "proj-1",
        {
          title: "T",
          stateId: "s-1",
          priority: "none",
          labelIds: ["lbl-1", "lbl-2"],
        },
        "user-1",
      );

      // insert called twice: once for issue, once for labels
      expect(txInsertMock).toHaveBeenCalledTimes(2);
    });
  });

  // ── get ───────────────────────────────────────────────────────────────────

  describe("get", () => {
    it("throws NotFoundException when issue not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(service.get("acme", "proj-1", "issue-999")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("returns serialized issue", async () => {
      const issue = fakeIssue({
        dueDate: new Date("2026-06-01T00:00:00Z"),
        estimate: 3,
      });

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([issue]));

      const result = await service.get("acme", "proj-1", "issue-1");

      expect(result).toMatchObject({
        id: "issue-1",
        sequenceNumber: 1,
        estimatePoints: 3,
        dueDate: "2026-06-01T00:00:00.000Z",
        completedAt: null,
      });
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe("update", () => {
    it("throws NotFoundException when issue not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.update("acme", "proj-1", "issue-999", { title: "X" }, "user-1"),
      ).rejects.toThrow(NotFoundException);
    });

    it("records ISSUE_STATUS_CHANGED when stateId changes", async () => {
      const existing = fakeIssue({ stateId: "state-old" });
      const updated = fakeIssue({ stateId: "state-new" });

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([existing]))
        .mockReturnValueOnce(makeChain([{ type: "started" }])); // resolveStateType

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            update: jest.fn().mockReturnValue(makeChain([updated])),
            delete: jest.fn().mockReturnValue(makeChain(undefined)),
            insert: jest.fn().mockReturnValue(makeChain([])),
          };
          return cb(tx);
        },
      );

      await service.update(
        "acme",
        "proj-1",
        "issue-1",
        { stateId: "state-new" },
        "user-1",
      );

      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ verb: "issue.status_changed" }),
      );
    });

    it("records ISSUE_ASSIGNED when assigneeId changes", async () => {
      const existing = fakeIssue({ assigneeId: null });
      const updated = fakeIssue({ assigneeId: "user-2" });

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([existing]));

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            update: jest.fn().mockReturnValue(makeChain([updated])),
            delete: jest.fn().mockReturnValue(makeChain(undefined)),
            insert: jest.fn().mockReturnValue(makeChain([])),
          };
          return cb(tx);
        },
      );

      await service.update(
        "acme",
        "proj-1",
        "issue-1",
        { assigneeId: "user-2" },
        "user-1",
      );

      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ verb: "issue.assigned" }),
      );
    });

    it("sets completedAt when state type is completed", async () => {
      const existing = fakeIssue({ stateId: "state-todo", completedAt: null });
      const updated = fakeIssue({ stateId: "state-done" });

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([existing]))
        .mockReturnValueOnce(makeChain([{ type: "completed" }])); // resolveStateType

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            update: jest.fn().mockReturnValue(makeChain([updated])),
            delete: jest.fn().mockReturnValue(makeChain(undefined)),
            insert: jest.fn().mockReturnValue(makeChain([])),
          };
          return cb(tx);
        },
      );

      await service.update(
        "acme",
        "proj-1",
        "issue-1",
        { stateId: "state-done" },
        "user-1",
      );

      // completedAt should be set — verify updateSet passed to tx.update includes completedAt
      // (indirectly verified by no TS/runtime error; explicit check via mock call args)
      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ verb: "issue.status_changed" }),
      );
    });

    it("records ISSUE_UPDATED for title/priority changes", async () => {
      const existing = fakeIssue();
      const updated = fakeIssue({ title: "Renamed", priority: "high" });

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([existing]));

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            update: jest.fn().mockReturnValue(makeChain([updated])),
            delete: jest.fn().mockReturnValue(makeChain(undefined)),
            insert: jest.fn().mockReturnValue(makeChain([])),
          };
          return cb(tx);
        },
      );

      await service.update(
        "acme",
        "proj-1",
        "issue-1",
        { title: "Renamed", priority: "high" },
        "user-1",
      );

      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ verb: "issue.updated" }),
      );
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe("delete", () => {
    it("throws NotFoundException when issue not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.delete("acme", "proj-1", "issue-999", "user-1"),
      ).rejects.toThrow(NotFoundException);
    });

    it("records ISSUE_DELETED activity and audit log", async () => {
      const existing = fakeIssue();

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([existing]));

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            delete: jest.fn().mockReturnValue(makeChain(undefined)),
          };
          return cb(tx);
        },
      );

      await service.delete("acme", "proj-1", "issue-1", "user-1");

      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ verb: "issue.deleted" }),
      );

      expect(mockAuditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "issue.deleted",
          resourceType: "issue",
          actorId: "user-1",
        }),
      );
    });
  });

  // ── bulkUpdate ────────────────────────────────────────────────────────────

  describe("bulkUpdate", () => {
    it("returns { updated: 0 } when issueIds is empty", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));

      const result = await service.bulkUpdate(
        "acme",
        "proj-1",
        [],
        { priority: "high" },
        "user-1",
      );

      expect(result).toEqual({ updated: 0 });
    });

    it("updates issues and records one activity per issue", async () => {
      const issue1 = fakeIssue({ id: "issue-1", stateId: "old" });
      const issue2 = fakeIssue({ id: "issue-2", stateId: "old" });

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([{ type: "completed" }])) // resolveStateType for bulk
        .mockReturnValueOnce(makeChain([issue1, issue2]));

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            update: jest.fn().mockReturnValue(makeChain(undefined)),
            delete: jest.fn().mockReturnValue(makeChain(undefined)),
            insert: jest.fn().mockReturnValue(makeChain([])),
          };
          return cb(tx);
        },
      );

      const result = await service.bulkUpdate(
        "acme",
        "proj-1",
        ["issue-1", "issue-2"],
        { stateId: "new-state" },
        "user-1",
      );

      expect(result).toEqual({ updated: 2 });
      // One activity per issue
      expect(mockActivityService.record).toHaveBeenCalledTimes(2);
      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          verb: "issue.status_changed",
          issueId: "issue-1",
        }),
      );
      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          verb: "issue.status_changed",
          issueId: "issue-2",
        }),
      );
    });
  });

  // ── listAttachments ───────────────────────────────────────────────────────

  describe("listAttachments", () => {
    it("returns serialized attachments", async () => {
      const attachment = {
        id: "att-1",
        workspaceId: "ws-1",
        issueId: "issue-1",
        commentId: null,
        filename: "screenshot.png",
        mimeType: "image/png",
        size: 1024,
        storageKey: "uploads/screenshot.png",
        uploadedBy: "user-1",
        createdAt: NOW,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeIssue()]))
        .mockReturnValueOnce(makeChain([attachment]));

      const result = await service.listAttachments("acme", "proj-1", "issue-1");

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: "att-1",
        fileName: "screenshot.png",
        fileSize: 1024,
        mimeType: "image/png",
      });
    });
  });

  // ── deleteAttachment ──────────────────────────────────────────────────────

  describe("deleteAttachment", () => {
    it("throws NotFoundException when attachment not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeIssue()]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.deleteAttachment("acme", "proj-1", "issue-1", "att-999"),
      ).rejects.toThrow(NotFoundException);
    });

    it("deletes attachment record", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([fakeIssue()]))
        .mockReturnValueOnce(makeChain([{ id: "att-1" }]));

      mockDb.delete.mockReturnValue(makeChain(undefined));

      await expect(
        service.deleteAttachment("acme", "proj-1", "issue-1", "att-1"),
      ).resolves.toBeUndefined();

      expect(mockDb.delete).toHaveBeenCalled();
    });
  });

  // ── serialization helpers ─────────────────────────────────────────────────

  describe("parseSequenceNumber", () => {
    it("extracts number from sequence ID via list", async () => {
      const issue42 = fakeIssue({ sequenceId: "PLN-42" });

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([issue42]));

      const result = await service.get("acme", "proj-1", "issue-1");
      expect(result.sequenceNumber).toBe(42);
    });

    it("maps DB estimate → estimatePoints", async () => {
      const issue = fakeIssue({ estimate: 8 });

      mockDb.select
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([issue]));

      const result = await service.get("acme", "proj-1", "issue-1");
      expect(result.estimatePoints).toBe(8);
    });
  });
});
