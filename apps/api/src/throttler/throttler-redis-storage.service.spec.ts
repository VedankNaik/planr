import { ThrottlerRedisStorageService } from "./throttler-redis-storage.service";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeStore() {
  const data: Record<string, { value: number; expiresAt: number }> = {};
  const blocked: Record<string, number> = {};

  const redis = {
    status: "ready",
    get: jest.fn(async (key: string) => {
      const b = blocked[key];
      if (b && Date.now() < b) return "1";
      delete blocked[key];
      return null;
    }),
    pttl: jest.fn(async (key: string) => {
      const b = blocked[key];
      if (b) return Math.max(0, b - Date.now());
      const d = data[key];
      if (!d) return -2;
      return Math.max(0, d.expiresAt - Date.now());
    }),
    pipeline: jest.fn(() => {
      const ops: Array<() => Promise<[null, number]>> = [];
      type Pipeline = {
        incr: jest.Mock;
        pttl: jest.Mock;
        exec: jest.Mock;
      };
      const p: Pipeline = {
        incr: jest.fn((key: string) => {
          ops.push(async () => {
            const d = data[key] ?? { value: 0, expiresAt: Infinity };
            d.value += 1;
            data[key] = d;
            return [null, d.value] as [null, number];
          });
          return p;
        }),
        pttl: jest.fn((key: string) => {
          ops.push(async () => {
            const d = data[key];
            const remaining = d ? Math.max(0, d.expiresAt - Date.now()) : -2;
            return [null, remaining] as [null, number];
          });
          return p;
        }),
        exec: jest.fn(async () => Promise.all(ops.map((op) => op()))),
      };
      return p;
    }),
    pexpire: jest.fn(async (key: string, ttl: number) => {
      const d = data[key];
      if (d) d.expiresAt = Date.now() + ttl;
    }),
    set: jest.fn(
      async (key: string, _val: string, _flag: string, ttl: number) => {
        blocked[key] = Date.now() + ttl;
      },
    ),
    quit: jest.fn(async () => {}),
  };

  const svc = new ThrottlerRedisStorageService("redis://localhost:6379");
  // Replace real ioredis with the mock — cast through unknown to bypass type check.
  // The mock only implements the methods used by ThrottlerRedisStorageService.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (svc as any).redis = redis;

  return { svc, redis, data, blocked };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("ThrottlerRedisStorageService", () => {
  describe("increment", () => {
    it("returns totalHits=1 and timeToExpire>0 on first hit", async () => {
      const { svc } = makeStore();

      const result = await svc.increment("key1", 60_000, 10, 0, "default");

      expect(result.totalHits).toBe(1);
      expect(result.timeToExpire).toBeGreaterThan(0);
      expect(result.isBlocked).toBe(false);
      expect(result.timeToBlockExpire).toBe(0);
    });

    it("increments totalHits on repeated calls", async () => {
      const { svc } = makeStore();

      await svc.increment("key2", 60_000, 10, 0, "default");
      await svc.increment("key2", 60_000, 10, 0, "default");
      const result = await svc.increment("key2", 60_000, 10, 0, "default");

      expect(result.totalHits).toBe(3);
    });

    it("does not set block when blockDuration=0 even if limit exceeded", async () => {
      const { svc } = makeStore();

      for (let i = 0; i < 5; i++) {
        await svc.increment("key3", 60_000, 3, 0, "default");
      }
      const result = await svc.increment("key3", 60_000, 3, 0, "default");

      expect(result.isBlocked).toBe(false);
    });

    it("sets isBlocked=true when limit exceeded and blockDuration>0", async () => {
      const { svc } = makeStore();

      for (let i = 0; i < 3; i++) {
        await svc.increment("key4", 60_000, 3, 30_000, "auth");
      }
      const result = await svc.increment("key4", 60_000, 3, 30_000, "auth");

      expect(result.isBlocked).toBe(true);
      expect(result.timeToBlockExpire).toBeGreaterThan(0);
    });

    it("returns blocked state on subsequent calls while blocked", async () => {
      const { svc } = makeStore();

      // Exceed limit first
      for (let i = 0; i < 4; i++) {
        await svc.increment("key5", 60_000, 3, 30_000, "auth");
      }

      // Next call should immediately return blocked (key5:blocked exists)
      const result = await svc.increment("key5", 60_000, 3, 30_000, "auth");

      expect(result.isBlocked).toBe(true);
      expect(result.totalHits).toBe(4); // limit + 1
    });

    it("returns timeToExpire=0 and isBlocked=true when blocked key exists", async () => {
      const { svc, redis } = makeStore();

      // Pre-seed blocked state by making the mock return a value for blockedKey
      const originalGet = redis.get;
      redis.get.mockImplementationOnce(async (key: string) => {
        if (key.endsWith(":blocked")) return "1";
        return originalGet(key);
      });
      redis.pttl.mockImplementationOnce(async () => 25_000);

      const result = await svc.increment("key6", 60_000, 5, 30_000, "auth");

      expect(result.isBlocked).toBe(true);
      expect(result.timeToExpire).toBe(0);
      expect(result.timeToBlockExpire).toBe(25);
    });

    it("sets TTL only on first hit (INCR returns 1)", async () => {
      const { svc, redis } = makeStore();

      await svc.increment("key7", 60_000, 10, 0, "default");
      await svc.increment("key7", 60_000, 10, 0, "default");

      // pexpire called once (first hit only)
      expect(redis.pexpire).toHaveBeenCalledTimes(1);
      expect(redis.pexpire).toHaveBeenCalledWith("key7", 60_000);
    });
  });

  describe("onModuleDestroy", () => {
    it("calls redis.quit()", async () => {
      const { svc, redis } = makeStore();

      await svc.onModuleDestroy();

      expect(redis.quit).toHaveBeenCalledTimes(1);
    });
  });
});
