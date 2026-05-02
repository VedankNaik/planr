import { Module } from "@nestjs/common";
import { SavedViewsController } from "./saved-views.controller";
import { SavedViewsService } from "./saved-views.service";
import { AuthModule } from "../auth/auth.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";

@Module({
  imports: [AuthModule],
  controllers: [SavedViewsController],
  providers: [SavedViewsService, WorkspaceRoleGuard],
  exports: [SavedViewsService],
})
export class SavedViewsModule {}
