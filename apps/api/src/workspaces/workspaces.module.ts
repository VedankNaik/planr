import { Module } from "@nestjs/common";
import { WorkspacesController } from "./workspaces.controller";
import { WorkspacesService } from "./workspaces.service";
import { WorkspaceRoleGuard } from "./workspace-role.guard";
import { AuthModule } from "../auth/auth.module";
import { CommonModule } from "../common/common.module";
import { QueueModule } from "../queue/queue.module";

@Module({
  imports: [AuthModule, CommonModule, QueueModule],
  controllers: [WorkspacesController],
  providers: [WorkspacesService, WorkspaceRoleGuard],
})
export class WorkspacesModule {}
