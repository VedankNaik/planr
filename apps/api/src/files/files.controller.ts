import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { filesContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { FilesService } from "./files.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  // ── Get presigned upload URL ───────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(filesContract.getPresignedUrl)
  getPresignedUrl(@CurrentUser() user: User) {
    return tsRestHandler(
      filesContract.getPresignedUrl,
      async ({ params, body }) => {
        const result = await this.filesService.getPresignedUrl(
          params.workspaceSlug,
          body,
          user.id,
        );
        return { status: 200 as const, body: result };
      },
    );
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(filesContract.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(filesContract.delete, async ({ params }) => {
      await this.filesService.delete(
        params.workspaceSlug,
        params.fileId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }
}
