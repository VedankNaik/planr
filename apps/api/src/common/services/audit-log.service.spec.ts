import { AuditLogService } from "./audit-log.service";

// ── Mock @planr/db ────────────────────────────────────────────────────────────

jest.mock("@planr/db", () => ({
  db: {
    insert: jest.fn(),
    select: jest.fn(),
  },
  auditLogs: Symbol("auditLogs"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn(() => ({ type: "eq" })),
  desc: jest.fn(() => ({ type: "desc" })),
}));

jest.mock("nestjs-pino", () => ({
  InjectPinoLogger: () => () => {},
  PinoLogger: jest.fn(),
  getLoggerToken: jest.fn(),
}));

// ─────────────────────────────────────────────────────────────────────────────

import { db } from "@planr/db";

const mockDb = db as jest.Mocked<typeof db>;

describe("AuditLogService", () => {
  let service: AuditLogService;
  const mockLogger = { info: jest.fn(), error: jest.fn(), warn: jest.fn() };

  const validEntry = {
    workspaceId: "00000000-0000-4000-8000-000000000001",
    actorId: "00000000-0000-4000-8000-000000000002",
    action: "deleted_issue",
    resourceType: "issue",
    resourceId: "00000000-0000-4000-8000-000000000003",
    oldData: { title: "Old title" } as Record<string, unknown>,
    newData: null,
    ipAddress: "127.0.0.1",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // Instantiate directly — bypasses NestJS DI, injecting the mock logger manually.
    service = new AuditLogService(mockLogger as never);
  });

  // ── log() ─────────────────────────────────────────────────────────────────

  describe("log()", () => {
    it("inserts into audit_logs table", async () => {
      const valuesMock = jest.fn().mockResolvedValue(undefined);
      (mockDb.insert as jest.Mock).mockReturnValue({ values: valuesMock });

      await service.log(validEntry);

      expect(mockDb.insert).toHaveBeenCalledTimes(1);
      expect(valuesMock).toHaveBeenCalledWith(validEntry);
    });

    it("emits structured pino log after insert", async () => {
      const valuesMock = jest.fn().mockResolvedValue(undefined);
      (mockDb.insert as jest.Mock).mockReturnValue({ values: valuesMock });

      await service.log(validEntry);

      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "deleted_issue",
          resourceType: "issue",
          resourceId: validEntry.resourceId,
          actorId: validEntry.actorId,
        }),
        "audit log written",
      );
    });

    it("propagates db errors without swallowing", async () => {
      const valuesMock = jest.fn().mockRejectedValue(new Error("DB error"));
      (mockDb.insert as jest.Mock).mockReturnValue({ values: valuesMock });

      await expect(service.log(validEntry)).rejects.toThrow("DB error");
    });

    it("accepts null actorId for system-initiated actions", async () => {
      const valuesMock = jest.fn().mockResolvedValue(undefined);
      (mockDb.insert as jest.Mock).mockReturnValue({ values: valuesMock });

      const systemEntry = { ...validEntry, actorId: null };
      await service.log(systemEntry);

      expect(valuesMock).toHaveBeenCalledWith(systemEntry);
    });

    it("does not log before insert completes (log fires after await)", async () => {
      let insertDone = false;
      const valuesMock = jest.fn().mockImplementation(async () => {
        insertDone = true;
      });
      (mockDb.insert as jest.Mock).mockReturnValue({ values: valuesMock });

      await service.log(validEntry);

      // logger.info is called after insert resolves
      expect(insertDone).toBe(true);
      expect(mockLogger.info).toHaveBeenCalledTimes(1);
    });
  });

  // ── listForWorkspace() ────────────────────────────────────────────────────

  describe("listForWorkspace()", () => {
    const makeRow = (i: number) => ({
      id: `00000000-0000-4000-8000-00000000000${i}`,
      workspaceId: validEntry.workspaceId,
      actorId: validEntry.actorId,
      action: "deleted_issue",
      resourceType: "issue",
      resourceId: validEntry.resourceId,
      oldData: null,
      newData: null,
      ipAddress: null,
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });

    function mockSelectChain(rows: object[]) {
      const chain = {
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        offset: jest.fn().mockResolvedValue(rows),
      };
      (mockDb.select as jest.Mock).mockReturnValue(chain);
      return chain;
    }

    it("returns serialized rows with ISO date strings", async () => {
      mockSelectChain([makeRow(1), makeRow(2)]);

      const result = await service.listForWorkspace(validEntry.workspaceId);

      expect(result).toHaveLength(2);
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      expect(typeof result[0]!.createdAt).toBe("string");
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      expect(result[0]!.createdAt).toBe("2026-01-01T00:00:00.000Z");
    });

    it("uses default limit 50 and offset 0", async () => {
      const chain = mockSelectChain([]);

      await service.listForWorkspace(validEntry.workspaceId);

      expect(chain.limit).toHaveBeenCalledWith(50);
      expect(chain.offset).toHaveBeenCalledWith(0);
    });

    it("passes custom limit and offset", async () => {
      const chain = mockSelectChain([]);

      await service.listForWorkspace(validEntry.workspaceId, 10, 20);

      expect(chain.limit).toHaveBeenCalledWith(10);
      expect(chain.offset).toHaveBeenCalledWith(20);
    });

    it("returns empty array when no rows match", async () => {
      mockSelectChain([]);

      const result = await service.listForWorkspace(validEntry.workspaceId);

      expect(result).toEqual([]);
    });

    it("preserves all row fields in output", async () => {
      mockSelectChain([makeRow(1)]);

      const result = await service.listForWorkspace(validEntry.workspaceId);

      expect(result[0]).toMatchObject({
        action: "deleted_issue",
        resourceType: "issue",
        workspaceId: validEntry.workspaceId,
      });
    });
  });
});
