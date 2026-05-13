import { Controller, UseGuards, UseInterceptors } from "@nestjs/common";
import {
  TsRestHandler,
  tsRestHandler,
  TsRestHandlerInterceptor,
} from "@ts-rest/nest";
import { webhooksContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { WebhooksService } from "./webhooks.service";
import {
  WorkspaceRoleGuard,
  RequireWorkspaceRole,
} from "../workspaces/workspace-role.guard";

@Controller()
@UseGuards(AuthGuard)
@UseInterceptors(TsRestHandlerInterceptor)
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  // ── List endpoints ─────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(webhooksContract.list)
  list() {
    return tsRestHandler(webhooksContract.list, async ({ params }) => {
      const data = await this.webhooksService.list(params.workspaceSlug);
      return { status: 200 as const, body: data };
    });
  }

  // ── Create endpoint ────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(webhooksContract.create)
  create() {
    return tsRestHandler(webhooksContract.create, async ({ params, body }) => {
      const endpoint = await this.webhooksService.create(
        params.workspaceSlug,
        body,
      );
      return { status: 201 as const, body: endpoint };
    });
  }

  // ── Update endpoint ────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(webhooksContract.update)
  update() {
    return tsRestHandler(webhooksContract.update, async ({ params, body }) => {
      const endpoint = await this.webhooksService.update(
        params.workspaceSlug,
        params.webhookId,
        body,
      );
      return { status: 200 as const, body: endpoint };
    });
  }

  // ── Delete endpoint ────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(webhooksContract.delete)
  delete() {
    return tsRestHandler(webhooksContract.delete, async ({ params }) => {
      await this.webhooksService.delete(params.workspaceSlug, params.webhookId);
      return { status: 204 as const, body: undefined };
    });
  }

  // ── List deliveries ────────────────────────────────────────────────────────

  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole("admin", "owner")
  @TsRestHandler(webhooksContract.listDeliveries)
  listDeliveries() {
    return tsRestHandler(
      webhooksContract.listDeliveries,
      async ({ params, query }) => {
        const page = query.page ?? 1;
        const pageSize = query.pageSize ?? 20;
        const deliveries = await this.webhooksService.listDeliveries(
          params.workspaceSlug,
          params.webhookId,
          page,
          pageSize,
        );
        return { status: 200 as const, body: deliveries };
      },
    );
  }
}
