import { Module } from "@nestjs/common";
import { ModulesFeatureController } from "./modules-feature.controller";
import { ModulesFeatureService } from "./modules-feature.service";
import { AuthModule } from "../auth/auth.module";
import { CommonModule } from "../common/common.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";

@Module({
  imports: [AuthModule, CommonModule],
  controllers: [ModulesFeatureController],
  providers: [ModulesFeatureService, WorkspaceRoleGuard],
  exports: [ModulesFeatureService],
})
export class ModulesFeatureModule {}
