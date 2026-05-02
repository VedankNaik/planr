import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { activitiesContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { ActivitiesService } from "./activities.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  // ── List by issue ──────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(activitiesContract.listByIssue)
  listByIssue() {
    return tsRestHandler(
      activitiesContract.listByIssue,
      async ({ params, query }) => {
        const data = await this.activitiesService.listByIssue(
          params.workspaceSlug,
          params.projectId,
          params.issueId,
          query,
        );
        return { status: 200 as const, body: data };
      },
    );
  }

  // ── List by project ────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("member", "admin", "owner")
  @TsRestHandler(activitiesContract.listByProject)
  listByProject() {
    return tsRestHandler(
      activitiesContract.listByProject,
      async ({ params, query }) => {
        const data = await this.activitiesService.listByProject(
          params.workspaceSlug,
          params.projectId,
          query,
        );
        return { status: 200 as const, body: data };
      },
    );
  }
}
