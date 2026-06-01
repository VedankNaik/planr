import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { issues } from "./issues";
import { users } from "./users";
import { workspaces } from "./workspaces";

export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(), // rich text HTML
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("comments_workspace_id_idx").on(t.workspaceId),
    index("comments_issue_id_idx").on(t.issueId),
    index("comments_user_id_idx").on(t.userId),
    // Compound index for sorted comment listing (chronological per issue)
    index("comments_issue_id_created_at_idx").on(t.issueId, t.createdAt),
  ],
);

export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;
