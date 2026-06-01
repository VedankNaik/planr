import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { issues } from "./issues";
import { projects } from "./projects";
import { users } from "./users";
import { workspaces } from "./workspaces";

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "cascade",
    }),
    issueId: uuid("issue_id").references(() => issues.id, {
      onDelete: "cascade",
    }),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    verb: text("verb").notNull(), // e.g. "created", "updated", "deleted"
    objectType: text("object_type").notNull(), // e.g. "issue", "comment"
    objectId: uuid("object_id").notNull(),
    oldValue: jsonb("old_value").$type<Record<string, unknown>>(),
    newValue: jsonb("new_value").$type<Record<string, unknown>>(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("activities_workspace_id_idx").on(t.workspaceId),
    index("activities_issue_id_idx").on(t.issueId),
    index("activities_project_id_idx").on(t.projectId),
    index("activities_created_at_idx").on(t.createdAt),
    // Compound indexes for cursor-based pagination (most common query patterns)
    index("activities_issue_id_created_at_idx").on(t.issueId, t.createdAt),
    index("activities_workspace_id_created_at_idx").on(
      t.workspaceId,
      t.createdAt,
    ),
  ],
);

export type Activity = typeof activities.$inferSelect;
export type NewActivity = typeof activities.$inferInsert;
