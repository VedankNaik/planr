import { Module } from "@nestjs/common";
import { FilesController } from "./files.controller";
import { FilesService } from "./files.service";
import { AuthModule } from "../auth/auth.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";

@Module({
  imports: [AuthModule],
  controllers: [FilesController],
  providers: [FilesService, WorkspaceRoleGuard],
  exports: [FilesService],
})
export class FilesModule {}
