import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { savedViewsContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { SavedViewsService } from "./saved-views.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class SavedViewsController {
  constructor(private readonly savedViewsService: SavedViewsService) {}

  // ── List ───────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(savedViewsContract.list)
  list(@CurrentUser() user: User) {
    return tsRestHandler(savedViewsContract.list, async ({ params }) => {
      const data = await this.savedViewsService.list(
        params.workspaceSlug,
        params.projectId,
        user.id,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(savedViewsContract.create)
  create(@CurrentUser() user: User) {
    return tsRestHandler(
      savedViewsContract.create,
      async ({ params, body }) => {
        const view = await this.savedViewsService.create(
          params.workspaceSlug,
          params.projectId,
          body,
          user.id,
        );
        return { status: 201 as const, body: view };
      },
    );
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(savedViewsContract.update)
  update(@CurrentUser() user: User) {
    return tsRestHandler(
      savedViewsContract.update,
      async ({ params, body }) => {
        const view = await this.savedViewsService.update(
          params.workspaceSlug,
          params.projectId,
          params.viewId,
          body,
          user.id,
        );
        return { status: 200 as const, body: view };
      },
    );
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(savedViewsContract.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(savedViewsContract.delete, async ({ params }) => {
      await this.savedViewsService.delete(
        params.workspaceSlug,
        params.projectId,
        params.viewId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }
}
