import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AuthModule } from "./auth/auth.module";
import { AppConfigModule } from "./config/config.module";
import { HealthController } from "./health/health.controller";
import { WorkspacesModule } from "./workspaces/workspaces.module";
import { ProjectsModule } from "./projects/projects.module";

@Module({
  imports: [AppConfigModule, AuthModule, WorkspacesModule, ProjectsModule],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
