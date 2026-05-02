import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { projectsContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { ProjectsService } from "./projects.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  // ── Projects ───────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(projectsContract.list)
  list() {
    return tsRestHandler(projectsContract.list, async ({ params }) => {
      const data = await this.projectsService.list(params.workspaceSlug);
      return { status: 200 as const, body: data };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(projectsContract.create)
  create(@CurrentUser() user: User) {
    return tsRestHandler(projectsContract.create, async ({ params, body }) => {
      const project = await this.projectsService.create(
        params.workspaceSlug,
        body,
        user.id,
      );
      return { status: 201 as const, body: project };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(projectsContract.get)
  get() {
    return tsRestHandler(projectsContract.get, async ({ params }) => {
      const project = await this.projectsService.get(
        params.workspaceSlug,
        params.projectId,
      );
      return { status: 200 as const, body: project };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(projectsContract.update)
  update() {
    return tsRestHandler(projectsContract.update, async ({ params, body }) => {
      const project = await this.projectsService.update(
        params.workspaceSlug,
        params.projectId,
        body,
      );
      return { status: 200 as const, body: project };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(projectsContract.delete)
  delete(@CurrentUser() user: User) {
    return tsRestHandler(projectsContract.delete, async ({ params }) => {
      await this.projectsService.delete(
        params.workspaceSlug,
        params.projectId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }

  // ── States ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(projectsContract.listStates)
  listStates() {
    return tsRestHandler(projectsContract.listStates, async ({ params }) => {
      const data = await this.projectsService.listStates(
        params.workspaceSlug,
        params.projectId,
      );
      return { status: 200 as const, body: data };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(projectsContract.createState)
  createState() {
    return tsRestHandler(
      projectsContract.createState,
      async ({ params, body }) => {
        const state = await this.projectsService.createState(
          params.workspaceSlug,
          params.projectId,
          body,
        );
        return { status: 201 as const, body: state };
      },
    );
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(projectsContract.updateState)
  updateState() {
    return tsRestHandler(
      projectsContract.updateState,
      async ({ params, body }) => {
        const state = await this.projectsService.updateState(
          params.workspaceSlug,
          params.projectId,
          params.stateId,
          body,
        );
        return { status: 200 as const, body: state };
      },
    );
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(projectsContract.deleteState)
  deleteState() {
    return tsRestHandler(projectsContract.deleteState, async ({ params }) => {
      await this.projectsService.deleteState(
        params.workspaceSlug,
        params.projectId,
        params.stateId,
      );
      return { status: 204 as const, body: undefined };
    });
  }

  // ── Project Members ────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(projectsContract.listMembers)
  listMembers() {
    return tsRestHandler(projectsContract.listMembers, async ({ params }) => {
      const data = await this.projectsService.listMembers(
        params.workspaceSlug,
        params.projectId,
      );
      return { status: 200 as const, body: data };
    });
  }

  // ── Labels ─────────────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(projectsContract.listLabels)
  listLabels() {
    return tsRestHandler(projectsContract.listLabels, async ({ params }) => {
      const data = await this.projectsService.listLabels(params.workspaceSlug);
      return { status: 200 as const, body: data };
    });
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(projectsContract.createLabel)
  createLabel(@CurrentUser() user: User) {
    return tsRestHandler(
      projectsContract.createLabel,
      async ({ params, body }) => {
        const label = await this.projectsService.createLabel(
          params.workspaceSlug,
          body,
          user.id,
        );
        return { status: 201 as const, body: label };
      },
    );
  }

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(projectsContract.deleteLabel)
  deleteLabel(@CurrentUser() user: User) {
    return tsRestHandler(projectsContract.deleteLabel, async ({ params }) => {
      await this.projectsService.deleteLabel(
        params.workspaceSlug,
        params.labelId,
        user.id,
      );
      return { status: 204 as const, body: undefined };
    });
  }
}
