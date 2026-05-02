import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AuthModule } from "./auth/auth.module";
import { AppConfigModule } from "./config/config.module";
import { HealthController } from "./health/health.controller";
import { WorkspacesModule } from "./workspaces/workspaces.module";

@Module({
  imports: [AppConfigModule, AuthModule, WorkspacesModule],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
