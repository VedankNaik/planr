import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { commentsContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { CommentsService } from "./comments.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  // ── List ───────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(commentsContract.list)
  list() {
    return tsRestHandler(commentsContract.list, async ({ params }) => {
      const data = await this.commentsService.list(
        params.workspaceSlug,
        params.projectId,
        params.issueId,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(commentsContract.create)
  create(@CurrentUser() user: User) {
    return tsRestHandler(commentsContract.create, async ({ params, body }) => {
      const comment = await this.commentsService.create(
        params.workspaceSlug,
        params.projectId,
        params.issueId,
        body,
        user.id,
      );
      return { status: 201 as const, body: comment };
    });
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(commentsContract.update)
  update(@CurrentUser() user: User) {
    return tsRestHandler(commentsContract.update, async ({ params, body }) => {
      const comment = await this.commentsService.update(
        params.workspaceSlug,
        params.projectId,
        params.issueId,
        params.commentId,
        body,
        user.id,
      );
      return { status: 200 as const, body: comment };
    });
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(commentsContract.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(commentsContract.delete, async ({ params }) => {
      await this.commentsService.delete(
        params.workspaceSlug,
        params.projectId,
        params.issueId,
        params.commentId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }
}
