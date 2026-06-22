import {
  customType,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { labels, projects, states } from "./projects";
import { users } from "./users";
import { workspaces } from "./workspaces";

export const issuePriorityEnum = pgEnum("issue_priority", [
  "urgent",
  "high",
  "medium",
  "low",
  "none",
]);

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

export const issues = pgTable(
  "issues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sequenceId: text("sequence_id").notNull(), // e.g. "PLN-42"
    title: text("title").notNull(),
    description: text("description"),
    stateId: uuid("state_id").references(() => states.id, {
      onDelete: "set null",
    }),
    priority: issuePriorityEnum("priority").notNull().default("none"),
    assigneeId: uuid("assignee_id").references(() => users.id, {
      onDelete: "set null",
    }),
    dueDate: timestamp("due_date", { withTimezone: true }),
    estimate: integer("estimate"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    position: integer("position").notNull().default(0),
    parentId: uuid("parent_id").references((): AnyPgColumn => issues.id, {
      onDelete: "set null",
    }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    searchVector: tsvector("search_vector"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("issues_workspace_id_idx").on(t.workspaceId),
    index("issues_project_id_idx").on(t.projectId),
    index("issues_state_id_idx").on(t.stateId),
    index("issues_assignee_id_idx").on(t.assigneeId),
    index("issues_created_at_idx").on(t.createdAt),
    index("issues_workspace_id_created_at_idx").on(t.workspaceId, t.createdAt),
    index("issues_parent_id_idx").on(t.parentId),
    // Indexes for common filter/sort patterns
    index("issues_priority_idx").on(t.priority),
    index("issues_due_date_idx").on(t.dueDate),
    index("issues_updated_at_idx").on(t.updatedAt),
    index("issues_project_id_state_id_idx").on(t.projectId, t.stateId),
    // GIN index on search_vector is created via manual migration 0007_gin_search_index.sql
    // Drizzle 0.45.x does not support .using("gin") on custom tsvector columns.
  ],
);

export const issueLabels = pgTable(
  "issue_labels",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    labelId: uuid("label_id")
      .notNull()
      .references(() => labels.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.labelId] }),
    index("issue_labels_workspace_id_idx").on(t.workspaceId),
    index("issue_labels_label_id_idx").on(t.labelId),
  ],
);

export type Issue = typeof issues.$inferSelect;
export type NewIssue = typeof issues.$inferInsert;
export type IssueLabel = typeof issueLabels.$inferSelect;
export type NewIssueLabel = typeof issueLabels.$inferInsert;
