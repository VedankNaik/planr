import { Module } from "@nestjs/common";
import { CommentsController } from "./comments.controller";
import { CommentsService } from "./comments.service";
import { AuthModule } from "../auth/auth.module";
import { CommonModule } from "../common/common.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";

@Module({
  imports: [AuthModule, CommonModule],
  controllers: [CommentsController],
  providers: [CommentsService, WorkspaceRoleGuard],
  exports: [CommentsService],
})
export class CommentsModule {}
