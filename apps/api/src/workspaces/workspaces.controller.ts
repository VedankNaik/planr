import { Controller, UseGuards, UseInterceptors, Req } from "@nestjs/common";
import type { Request } from "express";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { workspacesContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { WorkspacesService } from "./workspaces.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "./workspace-role.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @TsRestHandler(workspacesContract.list)
  list(@CurrentUser() user: User) {
    return tsRestHandler(workspacesContract.list, async () => {
      const data = await this.workspacesService.list(user.id);
      return { status: 200 as const, body: data };
    });
  }

  @TsRestHandler(workspacesContract.create)
  create(@CurrentUser() user: User, @Req() req: Request) {
    return tsRestHandler(workspacesContract.create, async ({ body }) => {
      const workspace = await this.workspacesService.create(user.id, body, req);
      return { status: 201 as const, body: workspace };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(workspacesContract.getBySlug)
  getBySlug() {
    return tsRestHandler(workspacesContract.getBySlug, async ({ params }) => {
      const workspace = await this.workspacesService.getBySlug(params.slug);
      return { status: 200 as const, body: workspace };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(workspacesContract.update)
  update() {
    return tsRestHandler(
      workspacesContract.update,
      async ({ params, body }) => {
        const workspace = await this.workspacesService.update(
          params.slug,
          body,
        );
        return { status: 200 as const, body: workspace };
      },
    );
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("owner")
  @TsRestHandler(workspacesContract.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(workspacesContract.delete, async ({ params }) => {
      await this.workspacesService.delete(params.slug, user.id);
      return { status: 204 as const, body: undefined };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(workspacesContract.listMembers)
  listMembers() {
    return tsRestHandler(workspacesContract.listMembers, async ({ params }) => {
      const members = await this.workspacesService.listMembers(params.slug);
      return { status: 200 as const, body: members };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(workspacesContract.inviteMember)
  inviteMember(@CurrentUser() user: User) {
    return tsRestHandler(
      workspacesContract.inviteMember,
      async ({ params, body }) => {
        const member = await this.workspacesService.inviteMember(
          params.slug,
          body.email,
          body.role,
          user.id,
        );
        return { status: 201 as const, body: member };
      },
    );
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(workspacesContract.updateMemberRole)
  updateMemberRole(@CurrentUser() user: User) {
    return tsRestHandler(
      workspacesContract.updateMemberRole,
      async ({ params, body }) => {
        const member = await this.workspacesService.updateMemberRole(
          params.slug,
          params.memberId,
          body.role,
          user.id,
        );
        return { status: 200 as const, body: member };
      },
    );
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(workspacesContract.removeMember)
  removeMember(@CurrentUser() user: User) {
    return tsRestHandler(
      workspacesContract.removeMember,
      async ({ params }) => {
        await this.workspacesService.removeMember(
          params.slug,
          params.memberId,
          user.id,
        );
        return { status: 204 as const, body: undefined };
      },
    );
  }
}
