import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AuthModule } from "./auth/auth.module";
import { AppConfigModule } from "./config/config.module";
import { AppConfigService } from "./config/app-config.service";
import { HealthController } from "./health/health.controller";
import { WorkspacesModule } from "./workspaces/workspaces.module";
import { ProjectsModule } from "./projects/projects.module";
import { IssuesModule } from "./issues/issues.module";
import { CommentsModule } from "./comments/comments.module";
import { ActivitiesModule } from "./activities/activities.module";
import { CyclesModule } from "./cycles/cycles.module";
import { ModulesFeatureModule } from "./modules-feature/modules-feature.module";
import { SavedViewsModule } from "./saved-views/saved-views.module";
import { FilesModule } from "./files/files.module";
import { WebhooksModule } from "./webhooks/webhooks.module";
import { ThrottlerConfigModule } from "./throttler/throttler-config.module";
import { ThrottlerRedisStorageService } from "./throttler/throttler-redis-storage.service";
import { QueueModule } from "./queue/queue.module";
import { AiModule } from "./ai/ai.module";
import { SyncModule } from "./sync/sync.module";
import { NotificationsModule } from "./notifications/notifications.module";

// ─── Learning: Rate limiting architecture ────────────────────────────────────
//
// Two named throttlers are registered:
//   - "default" : 100 req/min — applied globally to all routes via APP_GUARD
//   - "auth"    :   5 req/min — applied per-IP to auth endpoints via @Throttle
//
// State lives in Redis so limits are shared across all server instances
// (horizontal scaling). ThrottlerRedisStorageService owns the ioredis connection
// and implements the ThrottlerStorage interface.
//
// ThrottlerGuard registered as APP_GUARD = applied to every route automatically.
// Individual controllers override with @Throttle({ auth: { ... } }) or opt out
// with @SkipThrottle().

@Module({
  imports: [
    AppConfigModule,
    ThrottlerModule.forRootAsync({
      imports: [ThrottlerConfigModule, AppConfigModule],
      inject: [ThrottlerRedisStorageService, AppConfigService],
      useFactory: (
        storage: ThrottlerRedisStorageService,
        config: AppConfigService,
      ) => ({
        throttlers: [
          {
            name: "default",
            ttl: 60_000,
            limit: config.isDevelopment ? 10_000 : 100,
          },
          {
            name: "auth",
            ttl: 60_000,
            limit: config.isDevelopment ? 10_000 : 5,
          },
        ],
        storage,
      }),
    }),
    LoggerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        pinoHttp: {
          level: config.isDevelopment ? "debug" : "info",
          transport: config.isDevelopment
            ? {
                target: "pino-pretty",
                options: { colorize: true, singleLine: true },
              }
            : undefined,
          redact: ["req.headers.authorization", "req.headers.cookie"],
        },
      }),
    }),
    AuthModule,
    WorkspacesModule,
    ProjectsModule,
    IssuesModule,
    CommentsModule,
    ActivitiesModule,
    CyclesModule,
    ModulesFeatureModule,
    SavedViewsModule,
    FilesModule,
    WebhooksModule,
    QueueModule,
    AiModule,
    SyncModule,
    NotificationsModule,
  ],
  controllers: [AppController, HealthController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
