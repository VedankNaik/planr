import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { db, notifications, issues, users } from "@planr/db";
import { eq, and, isNull, inArray, desc, count } from "drizzle-orm";
import type { Notification as NotificationDto } from "@planr/schemas";

// ── Message builder ────────────────────────────────────────────────────────────

function buildMessage(
  type: string,
  actorName: string,
  sequenceId: string | null,
): string {
  switch (type) {
    case "issue_assigned":
      return sequenceId
        ? `${actorName} assigned ${sequenceId} to you`
        : `${actorName} assigned an issue to you`;
    case "issue_mentioned":
      return sequenceId
        ? `${actorName} mentioned you in ${sequenceId}`
        : `${actorName} mentioned you in an issue`;
    case "comment_added":
      return sequenceId
        ? `${actorName} commented on ${sequenceId}`
        : `${actorName} commented on an issue`;
    case "issue_status_changed":
      return sequenceId
        ? `${actorName} changed status of ${sequenceId}`
        : `${actorName} changed the status of an issue`;
    case "workspace_invite":
      return `${actorName} invited you to the workspace`;
    default:
      return `${actorName} sent you a notification`;
  }
}

// ── Serializer ─────────────────────────────────────────────────────────────────

function serializeNotification(
  row: {
    id: string;
    workspaceId: string;
    recipientId: string;
    actorId: string | null;
    type: string;
    issueId: string | null;
    readAt: Date | null;
    createdAt: Date;
  },
  message: string,
): NotificationDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    recipientId: row.recipientId,
    actorId: row.actorId ?? null,
    type: row.type as NotificationDto["type"],
    issueId: row.issueId ?? null,
    message,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

// ── Service ────────────────────────────────────────────────────────────────────

@Injectable()
export class NotificationsService {
  constructor(
    @InjectPinoLogger(NotificationsService.name)
    private readonly logger: PinoLogger,
  ) {}

  // ── List ───────────────────────────────────────────────────────────────────

  async list(
    userId: string,
    opts: { page: number; pageSize: number; unreadOnly?: boolean },
  ): Promise<{ items: NotificationDto[]; unreadCount: number }> {
    try {
      const { page, pageSize, unreadOnly } = opts;

      const baseWhere = eq(notifications.recipientId, userId);
      const filterWhere =
        unreadOnly === true
          ? and(baseWhere, isNull(notifications.readAt))
          : baseWhere;

      // Unread count (always across all notifications for current user)
      const [countRow] = await db
        .select({ value: count() })
        .from(notifications)
        .where(
          and(
            eq(notifications.recipientId, userId),
            isNull(notifications.readAt),
          ),
        );
      const unreadCount = countRow?.value ?? 0;

      // Paginated query with joins for actor name + issue sequenceId
      const rows = await db
        .select({
          id: notifications.id,
          workspaceId: notifications.workspaceId,
          recipientId: notifications.recipientId,
          actorId: notifications.actorId,
          type: notifications.type,
          issueId: notifications.issueId,
          readAt: notifications.readAt,
          createdAt: notifications.createdAt,
          actorName: users.name,
          sequenceId: issues.sequenceId,
        })
        .from(notifications)
        .leftJoin(users, eq(notifications.actorId, users.id))
        .leftJoin(issues, eq(notifications.issueId, issues.id))
        .where(filterWhere)
        .orderBy(desc(notifications.createdAt))
        .offset((page - 1) * pageSize)
        .limit(pageSize);

      const items = rows.map((row) => {
        const actorName = row.actorName ?? "Someone";
        const message = buildMessage(
          row.type,
          actorName,
          row.sequenceId ?? null,
        );
        return serializeNotification(row, message);
      });

      return { items, unreadCount };
    } catch (error) {
      this.logger.error({ error, userId }, "Failed to fetch notifications");
      throw new InternalServerErrorException("Failed to fetch notifications");
    }
  }

  // ── Mark read ──────────────────────────────────────────────────────────────

  async markRead(
    userId: string,
    notificationIds?: string[],
  ): Promise<{ updated: number }> {
    try {
      const now = new Date();

      if (notificationIds && notificationIds.length > 0) {
        // Mark specific notifications as read (only if owned by user)
        const result = await db
          .update(notifications)
          .set({ readAt: now })
          .where(
            and(
              eq(notifications.recipientId, userId),
              inArray(notifications.id, notificationIds),
              isNull(notifications.readAt),
            ),
          )
          .returning({ id: notifications.id });
        return { updated: result.length };
      }

      // Mark all unread notifications for this user as read
      const result = await db
        .update(notifications)
        .set({ readAt: now })
        .where(
          and(
            eq(notifications.recipientId, userId),
            isNull(notifications.readAt),
          ),
        )
        .returning({ id: notifications.id });
      return { updated: result.length };
    } catch (error) {
      this.logger.error(
        { error, userId, notificationIds },
        "Failed to mark notifications as read",
      );
      throw new InternalServerErrorException("Failed to update notifications");
    }
  }
}
