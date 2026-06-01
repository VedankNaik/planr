import { Test, TestingModule } from "@nestjs/testing";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { getQueueToken } from "@nestjs/bullmq";
import { getLoggerToken } from "nestjs-pino";
import { WorkspacesService } from "./workspaces.service";
import type { WorkspaceDto } from "./workspaces.service";
import { AuditLogService } from "../common/services/audit-log.service";
import { ActivityService } from "../common/services/activity.service";
import { AuthService } from "../auth/auth.service";
import { AppConfigService } from "../config/app-config.service";
import { QUEUE_NAMES } from "../queue/queue.constants";

// ── Mock @planr/db ────────────────────────────────────────────────────────────
// jest.mock is hoisted before variable declarations, so we must NOT reference
// any variables declared outside the factory. Instead we use jest.fn() inline
// and grab the mock handle via require() after the mock is set up.

jest.mock("@planr/db", () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    transaction: jest.fn(),
  },
  workspaces: Symbol("workspaces"),
  workspaceMembers: Symbol("workspaceMembers"),
  users: Symbol("users"),
  auditLogs: Symbol("auditLogs"),
  activities: Symbol("activities"),
}));

// Mock the entire better-auth package (ESM — Jest can't parse .mjs by default)
jest.mock("better-auth", () => ({
  betterAuth: jest.fn(() => ({ api: {}, handler: jest.fn() })),
}));
jest.mock("better-auth/adapters/drizzle", () => ({
  drizzleAdapter: jest.fn(),
}));
jest.mock("better-auth/plugins/organization", () => ({
  organization: jest.fn(),
}));
jest.mock("better-auth/node", () => ({
  fromNodeHeaders: jest.fn().mockReturnValue({}),
  toNodeHandler: jest.fn(),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn((_col: unknown, _val: unknown) => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
}));

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Creates a chainable Drizzle-like query builder that resolves to `rows`
 * when awaited.
 */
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

  return chain;
}

// ─────────────────────────────────────────────────────────────────────────────

const mockLogger = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const mockAuditLogService = {
  log: jest.fn().mockResolvedValue(undefined),
};

const mockActivityService = {
  record: jest.fn().mockResolvedValue(undefined),
};

const mockAuthService = {
  auth: {
    api: {
      createOrganization: jest.fn(),
    },
  },
};

const mockAppConfigService = {
  frontendUrl: "http://localhost:5173",
};

const mockEmailQueue = {
  add: jest.fn().mockResolvedValue(undefined),
};

describe("WorkspacesService", () => {
  let service: WorkspacesService;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockDb: any;

  beforeEach(async () => {
    // Access the mocked db *after* jest.mock has run
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
    jest.clearAllMocks();

    // Re-attach the resolved mock value for log after clearAllMocks
    mockAuditLogService.log.mockResolvedValue(undefined);
    mockActivityService.record.mockResolvedValue(undefined);
    mockEmailQueue.add.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkspacesService,
        {
          provide: getLoggerToken(WorkspacesService.name),
          useValue: mockLogger,
        },
        { provide: AuditLogService, useValue: mockAuditLogService },
        { provide: ActivityService, useValue: mockActivityService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: AppConfigService, useValue: mockAppConfigService },
        {
          provide: getQueueToken(QUEUE_NAMES.EMAIL),
          useValue: mockEmailQueue,
        },
      ],
    }).compile();

    service = module.get<WorkspacesService>(WorkspacesService);
  });

  // ── list ──────────────────────────────────────────────────────────────────

  describe("list", () => {
    it("returns workspaces for user", async () => {
      const now = new Date();
      const fakeWorkspace = {
        id: "ws-1",
        name: "Acme",
        slug: "acme",
        logoUrl: null,
        accentColor: null,
        plan: "free",
        createdAt: now,
      };

      mockDb.select.mockReturnValue(makeChain([{ workspace: fakeWorkspace }]));

      const result = await service.list("user-1");

      // Service serializes Date → ISO string
      expect(result).toEqual([
        { ...fakeWorkspace, createdAt: now.toISOString() },
      ]);
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe("create", () => {
    it("throws ConflictException when slug is already taken", async () => {
      // Slug conflict check returns an existing workspace
      mockDb.select.mockReturnValue(makeChain([{ id: "existing-ws" }]));

      await expect(
        service.create("user-1", { name: "Acme", slug: "acme" }, {} as any),
      ).rejects.toThrow(ConflictException);
    });

    it("returns a WorkspaceDto on success", async () => {
      const now = new Date();
      const fakeWorkspace = {
        id: "ba-org-id",
        name: "Acme",
        slug: "acme",
        logoUrl: null,
        accentColor: null,
        plan: "free",
        createdAt: now,
      };

      // No slug conflict
      mockDb.select.mockReturnValue(makeChain([]));

      // BA createOrganization returns a BA org
      mockAuthService.auth.api.createOrganization.mockResolvedValue({
        id: "ba-org-id",
      });

      // Transaction executes the callback with a tx that supports insert
      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const txInsertChain = makeChain([fakeWorkspace]);
          const tx = {
            insert: jest.fn().mockReturnValue(txInsertChain),
          };
          return cb(tx);
        },
      );

      const result: WorkspaceDto = await service.create(
        "user-1",
        { name: "Acme", slug: "acme" },
        {} as any,
      );

      expect(result).toEqual({
        ...fakeWorkspace,
        createdAt: now.toISOString(),
      });
    });
  });

  // ── getBySlug ─────────────────────────────────────────────────────────────

  describe("getBySlug", () => {
    it("throws NotFoundException when workspace not found", async () => {
      mockDb.select.mockReturnValue(makeChain([]));

      await expect(service.getBySlug("no-such-slug")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("returns workspace when found", async () => {
      const now = new Date();
      const fakeWorkspace = {
        id: "ws-1",
        name: "Acme",
        slug: "acme",
        logoUrl: null,
        accentColor: null,
        plan: "free",
        createdAt: now,
      };

      mockDb.select.mockReturnValue(makeChain([fakeWorkspace]));

      const result = await service.getBySlug("acme");
      // Service serializes Date → ISO string
      expect(result).toEqual({
        ...fakeWorkspace,
        createdAt: now.toISOString(),
      });
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe("delete", () => {
    it("calls audit log when deleting a workspace", async () => {
      const fakeWorkspace = {
        id: "ws-1",
        name: "Acme",
        slug: "acme",
        logoUrl: null,
        accentColor: null,
        plan: "free",
        createdAt: new Date(),
      };

      mockDb.select.mockReturnValue(makeChain([fakeWorkspace]));

      // Simulate transaction executing the callback
      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<void>) => {
          const txDeleteChain = makeChain(undefined);
          const tx = {
            delete: jest.fn().mockReturnValue(txDeleteChain),
          };
          return cb(tx);
        },
      );

      await service.delete("acme", "actor-1");

      expect(mockAuditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "workspace.deleted",
          resourceType: "workspace",
          actorId: "actor-1",
        }),
      );
    });
  });

  // ── inviteMember ──────────────────────────────────────────────────────────

  describe("inviteMember", () => {
    it("throws NotFoundException when user email is not found", async () => {
      const fakeWorkspace = { id: "ws-1", name: "Acme" };
      const fakeActor = { name: "Alice" };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace])) // workspace by slug
        .mockReturnValueOnce(makeChain([])) // user not found
        .mockReturnValueOnce(makeChain([fakeActor])); // actor lookup for invite email

      await expect(
        service.inviteMember("acme", "nobody@example.com", "member", "actor-1"),
      ).rejects.toThrow(NotFoundException);

      expect(mockEmailQueue.add).toHaveBeenCalledWith(
        "workspace-invite",
        expect.objectContaining({
          to: "nobody@example.com",
          template: "workspace_invite",
          data: expect.objectContaining({
            inviterName: "Alice",
            workspaceName: "Acme",
            inviteUrl: expect.stringContaining(
              encodeURIComponent("nobody@example.com"),
            ),
          }),
        }),
      );
    });

    it("when emailQueue.add throws, still throws NotFoundException", async () => {
      const fakeWorkspace = { id: "ws-1", name: "Acme" };
      const fakeActor = { name: "Alice" };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace])) // workspace by slug
        .mockReturnValueOnce(makeChain([])) // user not found
        .mockReturnValueOnce(makeChain([fakeActor])); // actor lookup for invite email

      mockEmailQueue.add.mockRejectedValueOnce(new Error("Redis down"));

      await expect(
        service.inviteMember("acme", "nobody@example.com", "member", "actor-1"),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws ConflictException when member already exists", async () => {
      const fakeWorkspace = { id: "ws-1" };
      const fakeUser = { id: "user-2" };
      const fakeExistingMember = { id: "mem-1" };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace])) // workspace by slug
        .mockReturnValueOnce(makeChain([fakeUser])) // user by email
        .mockReturnValueOnce(makeChain([fakeExistingMember])); // already member

      await expect(
        service.inviteMember("acme", "user2@example.com", "member", "actor-1"),
      ).rejects.toThrow(ConflictException);
    });

    it("calls activityService.record when invite succeeds", async () => {
      const fakeWorkspace = { id: "ws-1" };
      const fakeUser = { id: "user-2" };
      const newMember = {
        id: "mem-new",
        workspaceId: "ws-1",
        userId: "user-2",
        role: "member",
        joinedAt: new Date(),
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace])) // workspace by slug
        .mockReturnValueOnce(makeChain([fakeUser])) // user by email
        .mockReturnValueOnce(makeChain([])); // not already member

      // inviteMember now wraps insert + activity in db.transaction
      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const txInsertChain = makeChain([newMember]);
          const tx = { insert: jest.fn().mockReturnValue(txInsertChain) };
          return cb(tx);
        },
      );

      await service.inviteMember(
        "acme",
        "user2@example.com",
        "member",
        "actor-1",
      );

      expect(mockActivityService.record).toHaveBeenCalledWith(
        expect.objectContaining({ insert: expect.any(Function) }), // tx object
        expect.objectContaining({
          workspaceId: "ws-1",
          actorId: "actor-1",
          verb: "workspace.member_invited",
          objectType: "workspace_member",
          objectId: "mem-new",
          metadata: { role: "member" },
        }),
      );
    });
  });

  // ── listMembers ───────────────────────────────────────────────────────────

  describe("listMembers", () => {
    it("returns members for workspace", async () => {
      const now = new Date();
      const fakeWorkspace = { id: "ws-1" };
      const fakeMembers = [
        {
          id: "mem-1",
          workspaceId: "ws-1",
          userId: "user-1",
          role: "owner",
          joinedAt: now,
        },
        {
          id: "mem-2",
          workspaceId: "ws-1",
          userId: "user-2",
          role: "member",
          joinedAt: now,
        },
      ];

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace]))
        .mockReturnValueOnce(makeChain(fakeMembers));

      const result = await service.listMembers("acme");

      expect(result).toEqual(
        fakeMembers.map((m) => ({ ...m, joinedAt: now.toISOString() })),
      );
    });

    it("throws NotFoundException when workspace not found", async () => {
      mockDb.select.mockReturnValue(makeChain([]));

      await expect(service.listMembers("no-such-slug")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe("update", () => {
    it("throws NotFoundException when workspace not found", async () => {
      mockDb.select.mockReturnValue(makeChain([]));

      await expect(
        service.update("no-such-slug", { name: "New Name" }),
      ).rejects.toThrow(NotFoundException);
    });

    it("returns updated workspace on success", async () => {
      const now = new Date();
      const fakeWorkspace = {
        id: "ws-1",
        name: "Updated",
        slug: "acme",
        logoUrl: null,
        accentColor: null,
        plan: "free",
        createdAt: now,
      };

      mockDb.select.mockReturnValueOnce(makeChain([{ id: "ws-1" }]));
      mockDb.update.mockReturnValue(makeChain([fakeWorkspace]));

      const result = await service.update("acme", { name: "Updated" });

      expect(result).toEqual({
        ...fakeWorkspace,
        createdAt: now.toISOString(),
      });
    });
  });

  // ── updateMemberRole ──────────────────────────────────────────────────────

  describe("updateMemberRole", () => {
    it("throws NotFoundException when member not found", async () => {
      const fakeWorkspace = { id: "ws-1" };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace])) // workspace lookup
        .mockReturnValueOnce(makeChain([])); // member not found

      await expect(
        service.updateMemberRole("acme", "member-999", "admin", "actor-1"),
      ).rejects.toThrow(NotFoundException);
    });

    it("returns updated member and writes audit log on success", async () => {
      const now = new Date();
      const fakeWorkspace = { id: "ws-1" };
      const existingMember = {
        id: "mem-1",
        workspaceId: "ws-1",
        userId: "user-2",
        role: "member",
        joinedAt: now,
      };
      const updatedMember = { ...existingMember, role: "admin" };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace]))
        .mockReturnValueOnce(makeChain([existingMember]));

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<unknown>) => {
          const txUpdateChain = makeChain([updatedMember]);
          const tx = { update: jest.fn().mockReturnValue(txUpdateChain) };
          return cb(tx);
        },
      );

      const result = await service.updateMemberRole(
        "acme",
        "mem-1",
        "admin",
        "actor-1",
      );

      expect(result).toEqual({ ...updatedMember, joinedAt: now.toISOString() });
      expect(mockAuditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "member.role_changed",
          actorId: "actor-1",
        }),
      );
    });
  });

  // ── removeMember ──────────────────────────────────────────────────────────

  describe("removeMember", () => {
    it("calls audit log when removing a member", async () => {
      const fakeWorkspace = { id: "ws-1" };
      const fakeMember = {
        id: "mem-1",
        workspaceId: "ws-1",
        userId: "user-2",
        role: "member",
        joinedAt: new Date(),
      };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace])) // workspace lookup
        .mockReturnValueOnce(makeChain([fakeMember])); // member lookup

      mockDb.transaction.mockImplementation(
        async (cb: (tx: unknown) => Promise<void>) => {
          const txDeleteChain = makeChain(undefined);
          const tx = {
            delete: jest.fn().mockReturnValue(txDeleteChain),
          };
          return cb(tx);
        },
      );

      await service.removeMember("acme", "mem-1", "actor-1");

      expect(mockAuditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "member.removed",
          resourceType: "workspace_member",
          actorId: "actor-1",
        }),
      );
    });

    it("throws NotFoundException when member not found", async () => {
      const fakeWorkspace = { id: "ws-1" };

      mockDb.select
        .mockReturnValueOnce(makeChain([fakeWorkspace]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.removeMember("acme", "mem-999", "actor-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
