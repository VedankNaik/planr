import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { cyclesContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { CyclesService } from "./cycles.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class CyclesController {
  constructor(private readonly cyclesService: CyclesService) {}

  // ── List ───────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(cyclesContract.list)
  list() {
    return tsRestHandler(cyclesContract.list, async ({ params }) => {
      const data = await this.cyclesService.list(
        params.workspaceSlug,
        params.projectId,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(cyclesContract.create)
  create(@CurrentUser() user: User) {
    return tsRestHandler(cyclesContract.create, async ({ params, body }) => {
      const cycle = await this.cyclesService.create(
        params.workspaceSlug,
        params.projectId,
        body,
        user.id,
      );
      return { status: 201 as const, body: cycle };
    });
  }

  // ── Get ────────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(cyclesContract.get)
  get() {
    return tsRestHandler(cyclesContract.get, async ({ params }) => {
      const cycle = await this.cyclesService.get(
        params.workspaceSlug,
        params.projectId,
        params.cycleId,
      );
      return { status: 200 as const, body: cycle };
    });
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(cyclesContract.update)
  update(@CurrentUser() user: User) {
    return tsRestHandler(cyclesContract.update, async ({ params, body }) => {
      const cycle = await this.cyclesService.update(
        params.workspaceSlug,
        params.projectId,
        params.cycleId,
        body,
        user.id,
      );
      return { status: 200 as const, body: cycle };
    });
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(cyclesContract.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(cyclesContract.delete, async ({ params }) => {
      await this.cyclesService.delete(
        params.workspaceSlug,
        params.projectId,
        params.cycleId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }

  // ── List Issues ────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(cyclesContract.listIssues)
  listIssues() {
    return tsRestHandler(cyclesContract.listIssues, async ({ params }) => {
      const data = await this.cyclesService.listIssues(
        params.workspaceSlug,
        params.projectId,
        params.cycleId,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Add Issues ─────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(cyclesContract.addIssues)
  addIssues(@CurrentUser() user: User) {
    return tsRestHandler(cyclesContract.addIssues, async ({ params, body }) => {
      const result = await this.cyclesService.addIssues(
        params.workspaceSlug,
        params.projectId,
        params.cycleId,
        body.issueIds,
        user.id,
      );
      return { status: 201 as const, body: result };
    });
  }

  // ── Remove Issue ───────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(cyclesContract.removeIssue)
  removeIssue(@CurrentUser() user: User) {
    return tsRestHandler(cyclesContract.removeIssue, async ({ params }) => {
      await this.cyclesService.removeIssue(
        params.workspaceSlug,
        params.projectId,
        params.cycleId,
        params.issueId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }
}
