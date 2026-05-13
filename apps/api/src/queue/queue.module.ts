import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { BullBoardModule } from "@bull-board/nestjs";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import Redis from "ioredis";
import { AppConfigModule } from "../config/config.module";
import { AppConfigService } from "../config/app-config.service";
import { EmailModule } from "../email/email.module";
import { AiModule } from "../ai/ai.module";
import { QUEUE_NAMES } from "./queue.constants";
import { WebhookProcessor } from "./processors/webhook.processor";
import { EmailProcessor } from "./processors/email.processor";
import { AiProcessor } from "./processors/ai.processor";
import { NotificationsProcessor } from "./processors/notifications.processor";

// ── QueueModule ───────────────────────────────────────────────────────────────
//
// Centralised BullMQ setup. Registers Redis connection, all four queues, their
// processors, and the Bull Board admin UI at /admin/queues.
//
// Any module that needs to enqueue jobs imports QueueModule and injects the
// relevant queue via @InjectQueue(QUEUE_NAMES.xxx).
//
// Bull Board is included unconditionally for dev convenience. In production,
// add an auth middleware guard before the /admin/queues route.

@Module({
  imports: [
    AppConfigModule,
    EmailModule,
    AiModule,

    // ── Redis connection (shared by all queues) ────────────────────────────────
    BullModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        // BullMQ requires maxRetriesPerRequest: null on the Redis connection
        connection: new Redis(config.redisUrl, {
          maxRetriesPerRequest: null,
          enableReadyCheck: false,
        }),
      }),
    }),

    // ── Queue registrations ───────────────────────────────────────────────────
    BullModule.registerQueue(
      {
        name: QUEUE_NAMES.WEBHOOK,
        defaultJobOptions: {
          attempts: 4,
          backoff: { type: "exponential", delay: 1_000 }, // 1s, 2s, 4s, 8s
          removeOnComplete: { count: 100 },
          removeOnFail: { count: 500 },
        },
      },
      {
        name: QUEUE_NAMES.EMAIL,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 2_000 },
          removeOnComplete: { count: 100 },
          removeOnFail: { count: 500 },
        },
      },
      {
        name: QUEUE_NAMES.AI,
        defaultJobOptions: {
          attempts: 2,
          backoff: { type: "exponential", delay: 5_000 },
          removeOnComplete: { count: 50 },
          removeOnFail: { count: 200 },
        },
      },
      {
        name: QUEUE_NAMES.NOTIFICATIONS,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 1_000 },
          removeOnComplete: { count: 200 },
          removeOnFail: { count: 200 },
        },
      },
    ),

    // ── Bull Board admin UI at /admin/queues ──────────────────────────────────
    BullBoardModule.forRoot({
      route: "/admin/queues",
      adapter: ExpressAdapter,
    }),
    BullBoardModule.forFeature({
      name: QUEUE_NAMES.WEBHOOK,
      adapter: BullMQAdapter,
    }),
    BullBoardModule.forFeature({
      name: QUEUE_NAMES.EMAIL,
      adapter: BullMQAdapter,
    }),
    BullBoardModule.forFeature({
      name: QUEUE_NAMES.AI,
      adapter: BullMQAdapter,
    }),
    BullBoardModule.forFeature({
      name: QUEUE_NAMES.NOTIFICATIONS,
      adapter: BullMQAdapter,
    }),
  ],
  providers: [
    WebhookProcessor,
    EmailProcessor,
    AiProcessor,
    NotificationsProcessor,
  ],
  // Export BullModule so importing modules can use @InjectQueue(QUEUE_NAMES.xxx)
  exports: [BullModule],
})
export class QueueModule {}
