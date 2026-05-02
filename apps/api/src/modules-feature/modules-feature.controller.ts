import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { modulesContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { ModulesFeatureService } from "./modules-feature.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class ModulesFeatureController {
  constructor(private readonly modulesService: ModulesFeatureService) {}

  // ── List ───────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(modulesContract.list)
  list() {
    return tsRestHandler(modulesContract.list, async ({ params }) => {
      const data = await this.modulesService.list(
        params.workspaceSlug,
        params.projectId,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(modulesContract.create)
  create(@CurrentUser() user: User) {
    return tsRestHandler(modulesContract.create, async ({ params, body }) => {
      const mod = await this.modulesService.create(
        params.workspaceSlug,
        params.projectId,
        body,
        user.id,
      );
      return { status: 201 as const, body: mod };
    });
  }

  // ── Get ────────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(modulesContract.get)
  get() {
    return tsRestHandler(modulesContract.get, async ({ params }) => {
      const mod = await this.modulesService.get(
        params.workspaceSlug,
        params.projectId,
        params.moduleId,
      );
      return { status: 200 as const, body: mod };
    });
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(modulesContract.update)
  update(@CurrentUser() user: User) {
    return tsRestHandler(modulesContract.update, async ({ params, body }) => {
      const mod = await this.modulesService.update(
        params.workspaceSlug,
        params.projectId,
        params.moduleId,
        body,
        user.id,
      );
      return { status: 200 as const, body: mod };
    });
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(modulesContract.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(modulesContract.delete, async ({ params }) => {
      await this.modulesService.delete(
        params.workspaceSlug,
        params.projectId,
        params.moduleId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }

  // ── List Issues ────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(modulesContract.listIssues)
  listIssues() {
    return tsRestHandler(modulesContract.listIssues, async ({ params }) => {
      const data = await this.modulesService.listIssues(
        params.workspaceSlug,
        params.projectId,
        params.moduleId,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Add Issues ─────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(modulesContract.addIssues)
  addIssues(@CurrentUser() user: User) {
    return tsRestHandler(
      modulesContract.addIssues,
      async ({ params, body }) => {
        const result = await this.modulesService.addIssues(
          params.workspaceSlug,
          params.projectId,
          params.moduleId,
          body.issueIds,
          user.id,
        );
        return { status: 201 as const, body: result };
      },
    );
  }

  // ── Remove Issue ───────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(modulesContract.removeIssue)
  removeIssue(@CurrentUser() user: User) {
    return tsRestHandler(modulesContract.removeIssue, async ({ params }) => {
      await this.modulesService.removeIssue(
        params.workspaceSlug,
        params.projectId,
        params.moduleId,
        params.issueId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }
}
