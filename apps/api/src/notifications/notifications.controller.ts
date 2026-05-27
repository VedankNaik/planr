import { Controller, UseGuards } from "@nestjs/common";
import { TsRestHandler, tsRestHandler } from "@ts-rest/nest";
import { notificationsContract } from "@planr/contracts";
import { AuthGuard } from "../common/guards/auth.guard";
import { NotificationsService } from "./notifications.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { User } from "@planr/db";

@Controller()
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  // ── List ───────────────────────────────────────────────────────────────────

  @TsRestHandler(notificationsContract.list)
  list(@CurrentUser() user: User) {
    return tsRestHandler(notificationsContract.list, async ({ query }) => {
      const data = await this.notificationsService.list(user.id, {
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 20,
        unreadOnly: query.unreadOnly,
      });
      return { status: 200 as const, body: data };
    });
  }

  // ── Mark read ──────────────────────────────────────────────────────────────

  @TsRestHandler(notificationsContract.markRead)
  markRead(@CurrentUser() user: User) {
    return tsRestHandler(notificationsContract.markRead, async ({ body }) => {
      const result = await this.notificationsService.markRead(
        user.id,
        body.notificationIds,
      );
      return { status: 200 as const, body: result };
    });
  }
}
