import {
  index,
  pgEnum,
  pgTable,
  primaryKey,
  timestamp,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { issues } from "./issues";
import { projects } from "./projects";
import { workspaces } from "./workspaces";

export const cycleStatusEnum = pgEnum("cycle_status", [
  "draft",
  "active",
  "completed",
]);

export const cycles = pgTable(
  "cycles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    status: cycleStatusEnum("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("cycles_project_id_idx").on(t.projectId)],
);

export const cycleIssues = pgTable(
  "cycle_issues",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => cycles.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.cycleId, t.issueId] }),
    index("cycle_issues_workspace_id_idx").on(t.workspaceId),
    index("cycle_issues_issue_id_idx").on(t.issueId),
  ],
);

export type Cycle = typeof cycles.$inferSelect;
export type NewCycle = typeof cycles.$inferInsert;
export type CycleIssue = typeof cycleIssues.$inferSelect;
export type NewCycleIssue = typeof cycleIssues.$inferInsert;
