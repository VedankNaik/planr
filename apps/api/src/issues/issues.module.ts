import { Module } from "@nestjs/common";
import { IssuesController } from "./issues.controller";
import { IssuesService } from "./issues.service";
import { AuthModule } from "../auth/auth.module";
import { CommonModule } from "../common/common.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";

@Module({
  imports: [AuthModule, CommonModule],
  controllers: [IssuesController],
  providers: [IssuesService, WorkspaceRoleGuard],
  exports: [IssuesService],
})
export class IssuesModule {}
