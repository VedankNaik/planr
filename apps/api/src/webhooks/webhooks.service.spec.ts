import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";
import { WebhooksService } from "./webhooks.service";

// ── Mock @planr/db ────────────────────────────────────────────────────────────

jest.mock("@planr/db", () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  workspaces: Symbol("workspaces"),
  webhookEndpoints: Symbol("webhookEndpoints"),
  webhookDeliveries: Symbol("webhookDeliveries"),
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
  chain["returning"] = jest.fn().mockResolvedValue(rows);
  chain["values"] = jest.fn().mockReturnValue(chain);
  chain["set"] = jest.fn().mockReturnValue(chain);
  chain["where"] = jest.fn().mockReturnValue(chain);
  chain["limit"] = jest.fn().mockReturnValue(chain);
  chain["offset"] = jest.fn().mockReturnValue(chain);
  chain["orderBy"] = jest.fn().mockReturnValue(chain);
  chain["from"] = jest.fn().mockReturnValue(chain);
  return chain;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const FAKE_WS = { id: "00000000-0000-4000-a000-000000000001" };

function fakeEndpoint(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "00000000-0000-4000-a000-000000000002",
    workspaceId: FAKE_WS.id,
    url: "https://example.com/webhook",
    secret: "super-secret-value-16chars",
    events: ["issue.created", "issue.updated"],
    isActive: true,
    createdAt: new Date("2024-01-01T00:00:00Z"),
    ...overrides,
  };
}

function fakeDelivery(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "00000000-0000-4000-a000-000000000003",
    endpointId: "00000000-0000-4000-a000-000000000002",
    event: "issue.created",
    payload: { issueId: "abc" },
    status: "success",
    responseStatus: 200,
    createdAt: new Date("2024-01-01T00:00:01Z"),
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("WebhooksService", () => {
  let service: WebhooksService;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mockDb: (typeof import("@planr/db"))["db"];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [WebhooksService],
    }).compile();

    service = module.get(WebhooksService);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
  });

  afterEach(() => jest.clearAllMocks());

  // ── list ──────────────────────────────────────────────────────────────────

  describe("list", () => {
    it("returns serialised endpoints for the workspace", async () => {
      const ep = fakeEndpoint();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([ep]));

      const result = await service.list("my-ws");

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: ep.id,
        url: "https://example.com/webhook",
        events: ["issue.created", "issue.updated"],
        isActive: true,
      });
    });

    it("returns empty array when no endpoints registered", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      const result = await service.list("my-ws");

      expect(result).toHaveLength(0);
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(service.list("bad-ws")).rejects.toThrow(NotFoundException);
    });

    it("serialises createdAt as ISO string", async () => {
      const ep = fakeEndpoint();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([ep]));

      const [result] = await service.list("my-ws");

      expect(result!.createdAt).toBe("2024-01-01T00:00:00.000Z");
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe("create", () => {
    it("creates and returns the new endpoint", async () => {
      const ep = fakeEndpoint();
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([FAKE_WS]));
      (mockDb.insert as jest.Mock).mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([ep]),
        }),
      });

      const result = await service.create("my-ws", {
        url: "https://example.com/webhook",
        events: ["issue.created"],
        secret: "super-secret-value-16chars",
      });

      expect(result.id).toBe(ep.id);
      expect(result.events).toEqual(["issue.created", "issue.updated"]);
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.create("bad-ws", {
          url: "https://example.com/hook",
          events: ["issue.created"],
          secret: "super-secret-value-16chars",
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws if DB insert fails to return a row", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([FAKE_WS]));
      (mockDb.insert as jest.Mock).mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([]),
        }),
      });

      await expect(
        service.create("my-ws", {
          url: "https://example.com/hook",
          events: ["issue.created"],
          secret: "super-secret-value-16chars",
        }),
      ).rejects.toThrow("Failed to create webhook endpoint");
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe("update", () => {
    it("updates url and returns the updated endpoint", async () => {
      const ep = fakeEndpoint();
      const updated = fakeEndpoint({ url: "https://new.example.com/hook" });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([ep]));
      (mockDb.update as jest.Mock).mockReturnValue(makeChain([updated]));

      const result = await service.update("my-ws", ep.id as string, {
        url: "https://new.example.com/hook",
      });

      expect(result.url).toBe("https://new.example.com/hook");
    });

    it("updates isActive flag", async () => {
      const ep = fakeEndpoint();
      const updated = fakeEndpoint({ isActive: false });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([ep]));
      (mockDb.update as jest.Mock).mockReturnValue(makeChain([updated]));

      const result = await service.update("my-ws", ep.id as string, {
        isActive: false,
      });

      expect(result.isActive).toBe(false);
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.update("bad-ws", "some-id", { isActive: false }),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws NotFoundException if endpoint not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.update("my-ws", "bad-id", { isActive: false }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe("delete", () => {
    it("deletes the endpoint", async () => {
      const ep = fakeEndpoint();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([ep]));
      (mockDb.delete as jest.Mock).mockReturnValue({
        where: jest.fn().mockResolvedValue(undefined),
      });

      await expect(
        service.delete("my-ws", ep.id as string),
      ).resolves.toBeUndefined();
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(service.delete("bad-ws", "some-id")).rejects.toThrow(
        NotFoundException,
      );
    });

    it("throws NotFoundException if endpoint not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      await expect(service.delete("my-ws", "bad-id")).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── listDeliveries ────────────────────────────────────────────────────────

  describe("listDeliveries", () => {
    it("returns delivery history for an endpoint", async () => {
      const ep = fakeEndpoint();
      const delivery = fakeDelivery();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([ep]))
        .mockReturnValueOnce(makeChain([delivery]));

      const result = await service.listDeliveries(
        "my-ws",
        ep.id as string,
        1,
        20,
      );

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        event: "issue.created",
        status: "success",
        responseStatus: 200,
      });
    });

    it("returns empty array when no deliveries", async () => {
      const ep = fakeEndpoint();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([ep]))
        .mockReturnValueOnce(makeChain([]));

      const result = await service.listDeliveries(
        "my-ws",
        ep.id as string,
        1,
        20,
      );

      expect(result).toHaveLength(0);
    });

    it("serialises delivery createdAt as ISO string", async () => {
      const ep = fakeEndpoint();
      const delivery = fakeDelivery();
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([ep]))
        .mockReturnValueOnce(makeChain([delivery]));

      const [result] = await service.listDeliveries(
        "my-ws",
        ep.id as string,
        1,
        20,
      );

      expect(result!.createdAt).toBe("2024-01-01T00:00:01.000Z");
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.listDeliveries("bad-ws", "some-id", 1, 20),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws NotFoundException if endpoint not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.listDeliveries("my-ws", "bad-id", 1, 20),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── findActiveEndpointsForEvent ───────────────────────────────────────────

  describe("findActiveEndpointsForEvent", () => {
    it("returns endpoints subscribed to the given event", async () => {
      const ep = fakeEndpoint({ events: ["issue.created", "comment.created"] });
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([ep]));

      const result = await service.findActiveEndpointsForEvent(
        FAKE_WS.id,
        "issue.created",
      );

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe(ep.id);
    });

    it("excludes endpoints not subscribed to the event", async () => {
      const ep = fakeEndpoint({ events: ["comment.created"] });
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([ep]));

      const result = await service.findActiveEndpointsForEvent(
        FAKE_WS.id,
        "issue.created",
      );

      expect(result).toHaveLength(0);
    });

    it("returns empty array when no active endpoints", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      const result = await service.findActiveEndpointsForEvent(
        FAKE_WS.id,
        "issue.created",
      );

      expect(result).toHaveLength(0);
    });

    it("returns multiple endpoints subscribed to the same event", async () => {
      const ep1 = fakeEndpoint({ id: "ep-1", events: ["issue.created"] });
      const ep2 = fakeEndpoint({ id: "ep-2", events: ["issue.created"] });
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([ep1, ep2]));

      const result = await service.findActiveEndpointsForEvent(
        FAKE_WS.id,
        "issue.created",
      );

      expect(result).toHaveLength(2);
    });
  });

  // ── recordDelivery ────────────────────────────────────────────────────────

  describe("recordDelivery", () => {
    it("inserts a successful delivery record", async () => {
      const insertMock = {
        values: jest.fn().mockResolvedValue(undefined),
      };
      (mockDb.insert as jest.Mock).mockReturnValue(insertMock);

      await service.recordDelivery({
        endpointId: "ep-1",
        event: "issue.created",
        payload: { issueId: "abc" },
        status: "success",
        responseStatus: 200,
      });

      expect(mockDb.insert).toHaveBeenCalled();
      expect(insertMock.values).toHaveBeenCalledWith(
        expect.objectContaining({
          endpointId: "ep-1",
          event: "issue.created",
          status: "success",
          responseStatus: 200,
        }),
      );
    });

    it("inserts a failed delivery record with null responseStatus", async () => {
      const insertMock = {
        values: jest.fn().mockResolvedValue(undefined),
      };
      (mockDb.insert as jest.Mock).mockReturnValue(insertMock);

      await service.recordDelivery({
        endpointId: "ep-1",
        event: "issue.updated",
        payload: { issueId: "abc" },
        status: "failed",
        responseStatus: null,
      });

      expect(insertMock.values).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "failed",
          responseStatus: null,
        }),
      );
    });
  });
});
