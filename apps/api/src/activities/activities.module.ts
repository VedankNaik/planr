import { Module } from "@nestjs/common";
import { ActivitiesController } from "./activities.controller";
import { ActivitiesService } from "./activities.service";
import { AuthModule } from "../auth/auth.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";

@Module({
  imports: [AuthModule],
  controllers: [ActivitiesController],
  providers: [ActivitiesService, WorkspaceRoleGuard],
  exports: [ActivitiesService],
})
export class ActivitiesModule {}
