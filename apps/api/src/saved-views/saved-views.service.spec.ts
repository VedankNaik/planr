import { Test, TestingModule } from "@nestjs/testing";
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { SavedViewsService } from "./saved-views.service";

// ── Mock @planr/db ────────────────────────────────────────────────────────────

jest.mock("@planr/db", () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  workspaces: Symbol("workspaces"),
  projects: Symbol("projects"),
  savedViews: Symbol("savedViews"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn(() => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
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
  return chain;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const FAKE_WS = { id: "ws-1" };
const FAKE_PROJECT = { id: "proj-1" };

function fakeView(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "view-1",
    projectId: "proj-1",
    userId: "user-1",
    name: "High priority bugs",
    filters: { priority: "high" },
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("SavedViewsService", () => {
  let service: SavedViewsService;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mockDb: (typeof import("@planr/db"))["db"];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SavedViewsService],
    }).compile();

    service = module.get(SavedViewsService);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
  });

  afterEach(() => jest.clearAllMocks());

  // ── list ──────────────────────────────────────────────────────────────────

  describe("list", () => {
    it("returns views belonging to the requesting user", async () => {
      const view = fakeView();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([view]));

      const result = await service.list("my-ws", "proj-1", "user-1");

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: "view-1",
        name: "High priority bugs",
        filters: { priority: "high" },
      });
    });

    it("returns empty array when user has no views", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      const result = await service.list("my-ws", "proj-1", "user-1");

      expect(result).toHaveLength(0);
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(service.list("bad-ws", "proj-1", "user-1")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("throws NotFoundException if project not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      await expect(service.list("my-ws", "bad-proj", "user-1")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe("create", () => {
    it("creates a view with valid filters", async () => {
      const view = fakeView();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));
      (mockDb.insert as jest.Mock).mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([view]),
        }),
      });

      const result = await service.create(
        "my-ws",
        "proj-1",
        { name: "High priority bugs", filters: { priority: "high" } },
        "user-1",
      );

      expect(result.id).toBe("view-1");
      expect(result.filters).toEqual({ priority: "high" });
    });

    it("accepts empty filters object", async () => {
      const view = fakeView({ filters: {} });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));
      (mockDb.insert as jest.Mock).mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([view]),
        }),
      });

      const result = await service.create(
        "my-ws",
        "proj-1",
        { name: "All issues", filters: {} },
        "user-1",
      );

      expect(result.filters).toEqual({});
    });

    it("throws BadRequestException for invalid filter fields", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));

      await expect(
        service.create(
          "my-ws",
          "proj-1",
          { name: "Bad view", filters: { priority: "invalid-value" } },
          "user-1",
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.create(
          "bad-ws",
          "proj-1",
          { name: "x", filters: {} },
          "user-1",
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe("update", () => {
    it("updates view name for owner", async () => {
      const view = fakeView();
      const updated = fakeView({ name: "Renamed" });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([view]));
      (mockDb.update as jest.Mock).mockReturnValue(makeChain([updated]));

      const result = await service.update(
        "my-ws",
        "proj-1",
        "view-1",
        { name: "Renamed" },
        "user-1",
      );

      expect(result.name).toBe("Renamed");
    });

    it("updates filters with valid values", async () => {
      const view = fakeView();
      const updated = fakeView({ filters: { priority: "urgent" } });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([view]));
      (mockDb.update as jest.Mock).mockReturnValue(makeChain([updated]));

      const result = await service.update(
        "my-ws",
        "proj-1",
        "view-1",
        { filters: { priority: "urgent" } },
        "user-1",
      );

      expect(result.filters).toEqual({ priority: "urgent" });
    });

    it("throws BadRequestException for invalid filter values on update", async () => {
      const view = fakeView();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([view]));

      await expect(
        service.update(
          "my-ws",
          "proj-1",
          "view-1",
          { filters: { priority: "not-valid" } },
          "user-1",
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws ForbiddenException if caller is not the view owner", async () => {
      const view = fakeView({ userId: "other-user" });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([view]));

      await expect(
        service.update(
          "my-ws",
          "proj-1",
          "view-1",
          { name: "Hacked" },
          "user-1",
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it("throws NotFoundException if view not found", async () => {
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
    it("deletes view for owner", async () => {
      const view = fakeView();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([view]));
      (mockDb.delete as jest.Mock).mockReturnValue({
        where: jest.fn().mockResolvedValue(undefined),
      });

      await expect(
        service.delete("my-ws", "proj-1", "view-1", "user-1"),
      ).resolves.toBeUndefined();
    });

    it("throws ForbiddenException if caller is not the view owner", async () => {
      const view = fakeView({ userId: "other-user" });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([view]));

      await expect(
        service.delete("my-ws", "proj-1", "view-1", "user-1"),
      ).rejects.toThrow(ForbiddenException);
    });

    it("throws NotFoundException if view not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.delete("my-ws", "proj-1", "bad-id", "user-1"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── filter validation ─────────────────────────────────────────────────────

  describe("filter validation (via create)", () => {
    it("accepts all known valid filter fields", async () => {
      const validFilters = {
        stateId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        priority: "high",
        assigneeId: "b7e2f4c1-3d5a-4f8e-9b2c-1a6d7e8f9a0b",
      };
      const view = fakeView({ filters: validFilters });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));
      (mockDb.insert as jest.Mock).mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([view]),
        }),
      });

      await expect(
        service.create(
          "my-ws",
          "proj-1",
          { name: "My view", filters: validFilters },
          "user-1",
        ),
      ).resolves.toBeDefined();
    });

    it("rejects invalid UUID for stateId", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([FAKE_PROJECT]));

      await expect(
        service.create(
          "my-ws",
          "proj-1",
          { name: "Bad", filters: { stateId: "not-a-uuid" } },
          "user-1",
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
