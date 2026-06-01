import { sql } from "drizzle-orm";
import { index, pgEnum, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { issues } from "./issues";
import { users } from "./users";
import { workspaces } from "./workspaces";

export const notificationTypeEnum = pgEnum("notification_type", [
  "issue_assigned",
  "issue_mentioned",
  "comment_added",
  "issue_status_changed",
  "workspace_invite",
]);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),
    type: notificationTypeEnum("type").notNull(),
    issueId: uuid("issue_id").references(() => issues.id, {
      onDelete: "cascade",
    }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("notifications_recipient_id_idx").on(t.recipientId),
    index("notifications_workspace_id_idx").on(t.workspaceId),
    // Partial index — only unread notifications (faster unread count queries)
    index("notifications_unread_idx")
      .on(t.recipientId)
      .where(sql`read_at IS NULL`),
    // Compound index for sorted notification inbox (most recent first per user)
    index("notifications_recipient_id_created_at_idx").on(
      t.recipientId,
      t.createdAt,
    ),
  ],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
