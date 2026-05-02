import { Module } from "@nestjs/common";
import { ProjectsController } from "./projects.controller";
import { ProjectsService } from "./projects.service";
import { AuthModule } from "../auth/auth.module";
import { CommonModule } from "../common/common.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";

@Module({
  imports: [AuthModule, CommonModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, WorkspaceRoleGuard],
  exports: [ProjectsService],
})
export class ProjectsModule {}
