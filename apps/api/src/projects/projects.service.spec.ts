import { Test, TestingModule } from "@nestjs/testing";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { ProjectsService } from "./projects.service";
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
  projectMembers: Symbol("projectMembers"),
  states: Symbol("states"),
  labels: Symbol("labels"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn((_col: unknown, _val: unknown) => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
  asc: jest.fn((_col: unknown) => ({ type: "asc" })),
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
  chain["innerJoin"] = jest.fn().mockReturnValue(chain);
  chain["from"] = jest.fn().mockReturnValue(chain);
  chain["orderBy"] = jest.fn().mockReturnValue(chain);

  return chain;
}

// ─────────────────────────────────────────────────────────────────────────────

const mockAuditLogService = {
  log: jest.fn().mockResolvedValue(undefined),
};

const mockActivityService = {
  record: jest.fn().mockResolvedValue(undefined),
};

describe("ProjectsService", () => {
  let service: ProjectsService;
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
        ProjectsService,
        { provide: AuditLogService, useValue: mockAuditLogService },
        { provide: ActivityService, useValue: mockActivityService },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
  });

  // ── list ──────────────────────────────────────────────────────────────────

  describe("list", () => {
    it("throws NotFoundException when workspace not found", async () => {
      mockDb.select.mockReturnValue(makeChain([]));

      await expect(service.list("no-such-slug")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("returns serialized projects for workspace", async () => {
      const now = new Date();
      const fakeWorkspace = { id: "ws-1" };
      const fakeProject = {
        id: "proj-1",
        workspaceId: "ws-1",
        name: "Alpha",
        identifier: "ALF",
        description: null,
        logoUrl: null,
        status: "active",
        createdAt: now,
        updatedAt: now,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace]))
        .mockReturnValueOnce(makeChain([fakeProject]));

      const result = await service.list("acme");

      expect(result).toEqual([
        {
          id: "proj-1",
          workspaceId: "ws-1",
          name: "Alpha",
          identifier: "ALF",
          description: null,
          logoUrl: null,
          status: "active",
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ]);
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe("create", () => {
    it("throws NotFoundException when workspace not found", async () => {
      mockDb.select.mockReturnValue(makeChain([]));

      await expect(
        service.create("no-such", { name: "P", identifier: "P" }, "user-1"),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws ConflictException when identifier already in use", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }])) // workspace found
        .mockReturnValueOnce(makeChain([{ id: "proj-existing" }])); // identifier taken

      await expect(
        service.create("acme", { name: "P", identifier: "PLN" }, "user-1"),
      ).rejects.toThrow(ConflictException);
    });

    it("returns serialized project and records activity on success", async () => {
      const now = new Date();
      const fakeProject = {
        id: "proj-new",
        workspaceId: "ws-1",
        name: "Planr",
        identifier: "PLN",
        description: null,
        logoUrl: null,
        status: "active",
        createdAt: now,
        updatedAt: now,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }])) // workspace found
        .mockReturnValueOnce(makeChain([])); // identifier not taken

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const txInsertChain = makeChain([fakeProject]);
          const tx = { insert: jest.fn().mockReturnValue(txInsertChain) };
          return cb(tx);
        },
      );

      const result = await service.create(
        "acme",
        { name: "Planr", identifier: "PLN" },
        "user-1",
      );

      expect(result).toMatchObject({
        id: "proj-new",
        name: "Planr",
        identifier: "PLN",
        logoUrl: null,
      });

      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.objectContaining({ insert: expect.any(Function) }),
        expect.objectContaining({
          workspaceId: "ws-1",
          actorId: "user-1",
          verb: "project.created",
          objectType: "project",
          objectId: "proj-new",
        }),
      );
    });
  });

  // ── get ───────────────────────────────────────────────────────────────────

  describe("get", () => {
    it("throws NotFoundException when project not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(makeChain([]));

      await expect(service.get("acme", "proj-999")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("returns serialized project when found", async () => {
      const now = new Date();
      const fakeProject = {
        id: "proj-1",
        workspaceId: "ws-1",
        name: "Planr",
        identifier: "PLN",
        description: "A PM app",
        logoUrl: null,
        status: "active",
        createdAt: now,
        updatedAt: now,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(makeChain([fakeProject]));

      const result = await service.get("acme", "proj-1");

      expect(result).toMatchObject({
        id: "proj-1",
        name: "Planr",
        description: "A PM app",
        createdAt: now.toISOString(),
      });
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe("update", () => {
    it("returns updated project", async () => {
      const now = new Date();
      const fakeProject = {
        id: "proj-1",
        workspaceId: "ws-1",
        name: "Renamed",
        identifier: "PLN",
        description: null,
        logoUrl: null,
        status: "active",
        createdAt: now,
        updatedAt: now,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(makeChain([fakeProject]));

      mockDb.update.mockReturnValue(makeChain([fakeProject]));

      const result = await service.update("acme", "proj-1", {
        name: "Renamed",
      });

      expect(result.name).toBe("Renamed");
    });

    it("throws NotFoundException when project not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.update("acme", "proj-999", { name: "X" }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe("delete", () => {
    it("calls audit log on delete", async () => {
      const now = new Date();
      const fakeProject = {
        id: "proj-1",
        workspaceId: "ws-1",
        name: "Planr",
        identifier: "PLN",
        description: null,
        logoUrl: null,
        status: "active",
        createdAt: now,
        updatedAt: now,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(makeChain([fakeProject]));

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<void>) => {
          const tx = {
            delete: jest.fn().mockReturnValue(makeChain(undefined)),
          };
          return cb(tx);
        },
      );

      await service.delete("acme", "proj-1", "actor-1");

      expect(mockAuditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "project.deleted",
          resourceType: "project",
          actorId: "actor-1",
        }),
      );
    });
  });

  // ── listStates ────────────────────────────────────────────────────────────

  describe("listStates", () => {
    it("returns states ordered by position", async () => {
      const fakeStates = [
        {
          id: "s-1",
          projectId: "proj-1",
          name: "Backlog",
          color: "#95a5a6",
          type: "backlog",
          position: 0,
          isDefault: false,
        },
        {
          id: "s-2",
          projectId: "proj-1",
          name: "Todo",
          color: "#3498db",
          type: "unstarted",
          position: 1,
          isDefault: false,
        },
      ];

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(
          makeChain([
            {
              id: "proj-1",
              workspaceId: "ws-1",
              name: "P",
              identifier: "P",
              description: null,
              logoUrl: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        )
        .mockReturnValueOnce(makeChain(fakeStates));

      const result = await service.listStates("acme", "proj-1");

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({ name: "Backlog", isDefault: false });
    });
  });

  // ── createState ───────────────────────────────────────────────────────────

  describe("createState", () => {
    it("creates a state with provided position", async () => {
      const fakeState = {
        id: "s-new",
        projectId: "proj-1",
        name: "Review",
        color: "#9b59b6",
        type: "started",
        position: 5,
        isDefault: false,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(
          makeChain([
            {
              id: "proj-1",
              workspaceId: "ws-1",
              name: "P",
              identifier: "P",
              description: null,
              logoUrl: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        );

      mockDb.insert.mockReturnValue(makeChain([fakeState]));

      const result = await service.createState("acme", "proj-1", {
        name: "Review",
        color: "#9b59b6",
        type: "started",
        position: 5,
      });

      expect(result).toMatchObject({
        id: "s-new",
        name: "Review",
        type: "started",
        isDefault: false,
      });
    });

    it("appends state to end when position not provided", async () => {
      const existingStates = [{ position: 3 }, { position: 4 }];
      const fakeState = {
        id: "s-new",
        projectId: "proj-1",
        name: "Review",
        color: "#9b59b6",
        type: "started",
        position: 5,
        isDefault: false,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(
          makeChain([
            {
              id: "proj-1",
              workspaceId: "ws-1",
              name: "P",
              identifier: "P",
              description: null,
              logoUrl: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        )
        .mockReturnValueOnce(makeChain(existingStates));

      mockDb.insert.mockReturnValue(makeChain([fakeState]));

      const result = await service.createState("acme", "proj-1", {
        name: "Review",
        color: "#9b59b6",
        type: "started",
      });

      expect(result.position).toBe(5);
    });
  });

  // ── updateState ───────────────────────────────────────────────────────────

  describe("updateState", () => {
    it("throws NotFoundException when state not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(
          makeChain([
            {
              id: "proj-1",
              workspaceId: "ws-1",
              name: "P",
              identifier: "P",
              description: null,
              logoUrl: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        )
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.updateState("acme", "proj-1", "s-999", { name: "X" }),
      ).rejects.toThrow(NotFoundException);
    });

    it("returns updated state", async () => {
      const fakeUpdated = {
        id: "s-1",
        projectId: "proj-1",
        name: "Reviewed",
        color: "#9b59b6",
        type: "started",
        position: 2,
        isDefault: false,
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(
          makeChain([
            {
              id: "proj-1",
              workspaceId: "ws-1",
              name: "P",
              identifier: "P",
              description: null,
              logoUrl: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        )
        .mockReturnValueOnce(makeChain([{ id: "s-1" }]));

      mockDb.update.mockReturnValue(makeChain([fakeUpdated]));

      const result = await service.updateState("acme", "proj-1", "s-1", {
        name: "Reviewed",
      });

      expect(result.name).toBe("Reviewed");
    });
  });

  // ── deleteState ───────────────────────────────────────────────────────────

  describe("deleteState", () => {
    it("throws NotFoundException when state not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(
          makeChain([
            {
              id: "proj-1",
              workspaceId: "ws-1",
              name: "P",
              identifier: "P",
              description: null,
              logoUrl: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        )
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.deleteState("acme", "proj-1", "s-999"),
      ).rejects.toThrow(NotFoundException);
    });

    it("deletes state when found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(
          makeChain([
            {
              id: "proj-1",
              workspaceId: "ws-1",
              name: "P",
              identifier: "P",
              description: null,
              logoUrl: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        )
        .mockReturnValueOnce(makeChain([{ id: "s-1" }]));

      mockDb.delete.mockReturnValue(makeChain(undefined));

      await expect(
        service.deleteState("acme", "proj-1", "s-1"),
      ).resolves.toBeUndefined();
    });
  });

  // ── listMembers ───────────────────────────────────────────────────────────

  describe("listMembers", () => {
    it("returns serialized members", async () => {
      const memberJoinedAt = new Date();
      const fakeMembers = [
        {
          id: "pm-1",
          projectId: "proj-1",
          userId: "user-1",
          role: "admin",
          joinedAt: memberJoinedAt,
        },
        {
          id: "pm-2",
          projectId: "proj-1",
          userId: "user-2",
          role: "owner",
          joinedAt: memberJoinedAt,
        },
      ];

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(
          makeChain([
            {
              id: "proj-1",
              workspaceId: "ws-1",
              name: "P",
              identifier: "P",
              description: null,
              logoUrl: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        )
        .mockReturnValueOnce(makeChain(fakeMembers));

      const result = await service.listMembers("acme", "proj-1");

      expect(result).toHaveLength(2);
      // owner → admin mapping
      expect(result[1]!.role).toBe("admin");
      // all have joinedAt strings
      expect(typeof result[0]!.joinedAt).toBe("string");
    });
  });

  // ── listLabels ────────────────────────────────────────────────────────────

  describe("listLabels", () => {
    it("returns serialized labels", async () => {
      const fakeLabels = [
        {
          id: "lbl-1",
          workspaceId: "ws-1",
          projectId: null,
          name: "Bug",
          color: "#e74c3c",
        },
      ];

      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(makeChain(fakeLabels));

      const result = await service.listLabels("acme");

      expect(result).toEqual([
        {
          id: "lbl-1",
          workspaceId: "ws-1",
          projectId: null,
          name: "Bug",
          color: "#e74c3c",
        },
      ]);
    });
  });

  // ── createLabel ───────────────────────────────────────────────────────────

  describe("createLabel", () => {
    it("returns serialized label on success", async () => {
      const fakeLabel = {
        id: "lbl-new",
        workspaceId: "ws-1",
        projectId: null,
        name: "Feature",
        color: "#2ecc71",
      };

      mockDb.select.mockReturnValueOnce(makeChain([{ id: "ws-1" }]));
      mockDb.insert.mockReturnValue(makeChain([fakeLabel]));

      const result = await service.createLabel(
        "acme",
        { name: "Feature", color: "#2ecc71" },
        "user-1",
      );

      expect(result).toEqual({
        id: "lbl-new",
        workspaceId: "ws-1",
        projectId: null,
        name: "Feature",
        color: "#2ecc71",
      });
    });
  });

  // ── deleteLabel ───────────────────────────────────────────────────────────

  describe("deleteLabel", () => {
    it("throws NotFoundException when label not found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.deleteLabel("acme", "lbl-999", "actor-1"),
      ).rejects.toThrow(NotFoundException);
    });

    it("deletes label when found", async () => {
      mockDb.select
        .mockReturnValueOnce(makeChain([{ id: "ws-1" }]))
        .mockReturnValueOnce(makeChain([{ id: "lbl-1" }]));

      mockDb.delete.mockReturnValue(makeChain(undefined));

      await expect(
        service.deleteLabel("acme", "lbl-1", "actor-1"),
      ).resolves.toBeUndefined();
    });
  });
});
