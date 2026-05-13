import { Module } from "@nestjs/common";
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

@Module({
  imports: [
    AppConfigModule,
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
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
