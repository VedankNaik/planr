import { Module } from "@nestjs/common";
import { CyclesController } from "./cycles.controller";
import { CyclesService } from "./cycles.service";
import { AuthModule } from "../auth/auth.module";
import { CommonModule } from "../common/common.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";

@Module({
  imports: [AuthModule, CommonModule],
  controllers: [CyclesController],
  providers: [CyclesService, WorkspaceRoleGuard],
  exports: [CyclesService],
})
export class CyclesModule {}
