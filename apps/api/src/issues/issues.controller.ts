import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { issuesContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { IssuesService } from "./issues.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class IssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  // ── List ───────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(issuesContract.list)
  list() {
    return tsRestHandler(issuesContract.list, async ({ params, query }) => {
      const data = await this.issuesService.list(
        params.workspaceSlug,
        params.projectId,
        query,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(issuesContract.create)
  create(@CurrentUser() user: User) {
    return tsRestHandler(issuesContract.create, async ({ params, body }) => {
      const issue = await this.issuesService.create(
        params.workspaceSlug,
        params.projectId,
        body,
        user.id,
      );
      return { status: 201 as const, body: issue };
    });
  }

  // ── Get ────────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(issuesContract.get)
  get() {
    return tsRestHandler(issuesContract.get, async ({ params }) => {
      const issue = await this.issuesService.get(
        params.workspaceSlug,
        params.projectId,
        params.issueId,
      );
      return { status: 200 as const, body: issue };
    });
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(issuesContract.update)
  update(@CurrentUser() user: User) {
    return tsRestHandler(issuesContract.update, async ({ params, body }) => {
      const issue = await this.issuesService.update(
        params.workspaceSlug,
        params.projectId,
        params.issueId,
        body,
        user.id,
      );
      return { status: 200 as const, body: issue };
    });
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(issuesContract.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(issuesContract.delete, async ({ params }) => {
      await this.issuesService.delete(
        params.workspaceSlug,
        params.projectId,
        params.issueId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }

  // ── Bulk Update ────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(issuesContract.bulkUpdate)
  bulkUpdate(@CurrentUser() user: User) {
    return tsRestHandler(
      issuesContract.bulkUpdate,
      async ({ params, body }) => {
        const result = await this.issuesService.bulkUpdate(
          params.workspaceSlug,
          params.projectId,
          body.issueIds,
          body.update,
          user.id,
        );
        return { status: 200 as const, body: result };
      },
    );
  }

  // ── Attachments ────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(issuesContract.listAttachments)
  listAttachments() {
    return tsRestHandler(issuesContract.listAttachments, async ({ params }) => {
      const data = await this.issuesService.listAttachments(
        params.workspaceSlug,
        params.projectId,
        params.issueId,
      );
      return { status: 200 as const, body: data };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(issuesContract.deleteAttachment)
  deleteAttachment() {
    return tsRestHandler(
      issuesContract.deleteAttachment,
      async ({ params }) => {
        await this.issuesService.deleteAttachment(
          params.workspaceSlug,
          params.projectId,
          params.issueId,
          params.attachmentId,
        );
        return { status: 204 as const, body: undefined };
      },
    );
  }
}
