import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Response } from "express";
import { AuthGuard } from "../common/guards/auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { SyncService } from "./sync.service";
import type { User } from "@planr/db";

// ─── Learning: Electric shape endpoints ──────────────────────────────────────
//
// Every GET endpoint here:
//   1. Requires an authenticated session (AuthGuard + @CurrentUser)
//   2. Validates workspace / project membership before proxying
//   3. Injects server-side where clauses — clients cannot override them
//
// The @SkipThrottle decorator is applied at the controller level because
// Electric shape connections are long-lived (SSE / long-poll). The default
// 100 req/min throttle would trigger for any client keeping a persistent
// sync connection alive.
//
// Two categories of shapes:
//
//   Workspace-scoped: require `workspaceId` query param.
//     Verified by assertWorkspaceMember() before proxying.
//
//   Project-scoped: require `projectId` query param.
//     Verified by assertProjectAccess() (which checks workspace membership).
//
// Migration 0006 added workspace_id to comments, issue_labels, cycle_issues,
// and module_issues — all four are now covered below with workspace-scoped shapes.

type ElectricQuery = {
  workspaceId?: string;
  projectId?: string;
  offset?: string;
  handle?: string;
  live?: string;
  live_sse?: string;
};

function requireWorkspaceId(query: ElectricQuery): string {
  if (!query.workspaceId) {
    throw new BadRequestException("workspaceId query param is required");
  }
  return query.workspaceId;
}

function requireProjectId(query: ElectricQuery): string {
  if (!query.projectId) {
    throw new BadRequestException("projectId query param is required");
  }
  return query.projectId;
}

@Controller("sync/shapes")
@UseGuards(AuthGuard)
@SkipThrottle()
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  // ── Workspace-scoped shapes ───────────────────────────────────────────────

  @Get("issues")
  async issues(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "issues",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }

  @Get("projects")
  async projects(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "projects",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }

  @Get("workspace-members")
  async workspaceMembers(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "workspace_members",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }

  @Get("labels")
  async labels(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "labels",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }

  @Get("activities")
  async activities(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "activities",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }

  @Get("notifications")
  async notifications(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    // Scope notifications to workspace AND the current user as recipient
    await this.syncService.proxyShape(
      res,
      "notifications",
      {
        where: "workspace_id = $1 AND recipient_id = $2",
        "params[1]": workspaceId,
        "params[2]": user.id,
      },
      query as Record<string, string>,
    );
  }

  // ── Project-scoped shapes ─────────────────────────────────────────────────

  @Get("states")
  async states(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const projectId = requireProjectId(query);
    await this.syncService.assertProjectAccess(user.id, projectId);
    await this.syncService.proxyShape(
      res,
      "states",
      { where: "project_id = $1", "params[1]": projectId },
      query as Record<string, string>,
    );
  }

  @Get("project-members")
  async projectMembers(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const projectId = requireProjectId(query);
    await this.syncService.assertProjectAccess(user.id, projectId);
    await this.syncService.proxyShape(
      res,
      "project_members",
      { where: "project_id = $1", "params[1]": projectId },
      query as Record<string, string>,
    );
  }

  @Get("cycles")
  async cycles(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const projectId = requireProjectId(query);
    await this.syncService.assertProjectAccess(user.id, projectId);
    await this.syncService.proxyShape(
      res,
      "cycles",
      { where: "project_id = $1", "params[1]": projectId },
      query as Record<string, string>,
    );
  }

  @Get("modules")
  async modules(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const projectId = requireProjectId(query);
    await this.syncService.assertProjectAccess(user.id, projectId);
    await this.syncService.proxyShape(
      res,
      "modules",
      { where: "project_id = $1", "params[1]": projectId },
      query as Record<string, string>,
    );
  }

  @Get("saved-views")
  async savedViews(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const projectId = requireProjectId(query);
    await this.syncService.assertProjectAccess(user.id, projectId);
    // Saved views are user-private within a project
    await this.syncService.proxyShape(
      res,
      "saved_views",
      {
        where: "project_id = $1 AND user_id = $2",
        "params[1]": projectId,
        "params[2]": user.id,
      },
      query as Record<string, string>,
    );
  }

  // ── Workspace-scoped junction tables (workspace_id added in migration 0006) ─

  @Get("comments")
  async comments(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "comments",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }

  @Get("issue-labels")
  async issueLabels(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "issue_labels",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }

  @Get("cycle-issues")
  async cycleIssues(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "cycle_issues",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }

  @Get("module-issues")
  async moduleIssues(
    @CurrentUser() user: User,
    @Query() query: ElectricQuery,
    @Res() res: Response,
  ): Promise<void> {
    const workspaceId = requireWorkspaceId(query);
    await this.syncService.assertWorkspaceMember(user.id, workspaceId);
    await this.syncService.proxyShape(
      res,
      "module_issues",
      { where: "workspace_id = $1", "params[1]": workspaceId },
      query as Record<string, string>,
    );
  }
}
