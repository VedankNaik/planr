import { Injectable, OnModuleDestroy } from "@nestjs/common";
import type { ThrottlerStorage } from "@nestjs/throttler";
import Redis from "ioredis";

// ThrottlerStorageRecord is not re-exported from the @nestjs/throttler index.
// Define it locally to match the interface expected by ThrottlerStorage.increment.
interface ThrottlerStorageRecord {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

// ─── Learning: Custom ThrottlerStorage with Redis ─────────────────────────────
//
// @nestjs/throttler ships with an in-memory storage adapter. For production
// (multiple server instances), rate-limit state must live in Redis so every
// instance shares the same hit counts.
//
// The interface requires a single method:
//   increment(key, ttl, limit, blockDuration, throttlerName): Promise<ThrottlerStorageRecord>
//
// Implementation uses a Redis pipeline:
//   1. INCR  → atomically increment hit counter
//   2. PTTL  → milliseconds remaining on the key
//   3. PEXPIRE on first hit → sets the sliding window
//
// Block keys (key:blocked) are separate entries set only when a client
// exceeds the limit AND blockDuration > 0.

@Injectable()
export class ThrottlerRedisStorageService
  implements ThrottlerStorage, OnModuleDestroy
{
  readonly redis: Redis;

  constructor(redisUrl: string) {
    this.redis = new Redis(redisUrl, {
      lazyConnect: true,
      enableReadyCheck: false,
      maxRetriesPerRequest: 1,
    });
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    _throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const blockedKey = `${key}:blocked`;

    const isBlockedStr = await this.redis.get(blockedKey);
    if (isBlockedStr) {
      const blockPttl = await this.redis.pttl(blockedKey);
      return {
        totalHits: limit + 1,
        timeToExpire: 0,
        isBlocked: true,
        timeToBlockExpire: Math.max(0, Math.ceil(blockPttl / 1000)),
      };
    }

    const pipeline = this.redis.pipeline();
    pipeline.incr(key);
    pipeline.pttl(key);
    const results = (await pipeline.exec()) as [Error | null, number][] | null;

    const totalHits = results?.[0]?.[1] ?? 1;
    let pttl = results?.[1]?.[1] ?? 0;

    if (totalHits === 1) {
      await this.redis.pexpire(key, ttl);
      pttl = ttl;
    }

    const timeToExpire = Math.max(0, Math.ceil(pttl / 1000));

    let isBlocked = false;
    let timeToBlockExpire = 0;

    if (totalHits > limit && blockDuration > 0) {
      isBlocked = true;
      await this.redis.set(blockedKey, "1", "PX", blockDuration);
      timeToBlockExpire = Math.ceil(blockDuration / 1000);
    }

    return { totalHits, timeToExpire, isBlocked, timeToBlockExpire };
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }
}
