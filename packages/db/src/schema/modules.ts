import {
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { issues } from "./issues";
import { projects } from "./projects";
import { workspaces } from "./workspaces";

export const moduleStatusEnum = pgEnum("module_status", [
  "backlog",
  "in_progress",
  "paused",
  "completed",
  "cancelled",
]);

// Named projectModules to avoid collision with JS/NestJS `modules` keyword
export const projectModules = pgTable(
  "modules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    status: moduleStatusEnum("status").notNull().default("backlog"),
    startDate: timestamp("start_date", { withTimezone: true }),
    targetDate: timestamp("target_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("modules_project_id_idx").on(t.projectId)],
);

export const moduleIssues = pgTable(
  "module_issues",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => projectModules.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.moduleId, t.issueId] }),
    index("module_issues_workspace_id_idx").on(t.workspaceId),
    index("module_issues_issue_id_idx").on(t.issueId),
  ],
);

export type ProjectModule = typeof projectModules.$inferSelect;
export type NewProjectModule = typeof projectModules.$inferInsert;
export type ModuleIssue = typeof moduleIssues.$inferSelect;
export type NewModuleIssue = typeof moduleIssues.$inferInsert;
