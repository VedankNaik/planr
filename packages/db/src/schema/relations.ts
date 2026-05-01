import { relations } from "drizzle-orm";
import { activities } from "./activities";
import { auditLogs } from "./audit";
import {
  accounts,
  organizationInvitations,
  organizationMembers,
  organizations,
  sessions,
} from "./auth";
import { comments } from "./comments";
import { cycleIssues, cycles } from "./cycles";
import { fileAttachments } from "./files";
import { issueLabels, issues } from "./issues";
import { moduleIssues, projectModules } from "./modules";
import { notifications } from "./notifications";
import { labels, projectMembers, projects, states } from "./projects";
import { users } from "./users";
import { savedViews } from "./views";
import { webhookDeliveries, webhookEndpoints } from "./webhooks";
import { workspaceMembers, workspaces } from "./workspaces";

// ─── Better Auth Relations ────────────────────────────────────────────────────

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
}));

export const organizationsRelations = relations(organizations, ({ many }) => ({
  members: many(organizationMembers),
  invitations: many(organizationInvitations),
}));

export const organizationMembersRelations = relations(
  organizationMembers,
  ({ one }) => ({
    organization: one(organizations, {
      fields: [organizationMembers.organizationId],
      references: [organizations.id],
    }),
    user: one(users, {
      fields: [organizationMembers.userId],
      references: [users.id],
    }),
  }),
);

export const organizationInvitationsRelations = relations(
  organizationInvitations,
  ({ one }) => ({
    organization: one(organizations, {
      fields: [organizationInvitations.organizationId],
      references: [organizations.id],
    }),
    inviter: one(users, {
      fields: [organizationInvitations.inviterId],
      references: [users.id],
    }),
  }),
);

// ─── Users ───────────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
  organizationMemberships: many(organizationMembers),
  workspaceMemberships: many(workspaceMembers),
  projectMemberships: many(projectMembers),
  assignedIssues: many(issues, { relationName: "assignee" }),
  createdIssues: many(issues, { relationName: "creator" }),
  comments: many(comments),
  activities: many(activities),
  notifications: many(notifications, { relationName: "recipient" }),
  auditLogs: many(auditLogs),
}));

// ─── Workspaces ───────────────────────────────────────────────────────────────

export const workspacesRelations = relations(workspaces, ({ many }) => ({
  members: many(workspaceMembers),
  projects: many(projects),
  labels: many(labels),
  issues: many(issues),
  activities: many(activities),
  notifications: many(notifications),
  webhookEndpoints: many(webhookEndpoints),
  auditLogs: many(auditLogs),
  fileAttachments: many(fileAttachments),
}));

export const workspaceMembersRelations = relations(
  workspaceMembers,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [workspaceMembers.workspaceId],
      references: [workspaces.id],
    }),
    user: one(users, {
      fields: [workspaceMembers.userId],
      references: [users.id],
    }),
  }),
);

// ─── Projects ─────────────────────────────────────────────────────────────────

export const projectsRelations = relations(projects, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [projects.workspaceId],
    references: [workspaces.id],
  }),
  members: many(projectMembers),
  states: many(states),
  issues: many(issues),
  cycles: many(cycles),
  modules: many(projectModules),
  savedViews: many(savedViews),
}));

export const projectMembersRelations = relations(projectMembers, ({ one }) => ({
  project: one(projects, {
    fields: [projectMembers.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [projectMembers.userId],
    references: [users.id],
  }),
}));

export const statesRelations = relations(states, ({ one, many }) => ({
  project: one(projects, {
    fields: [states.projectId],
    references: [projects.id],
  }),
  issues: many(issues),
}));

export const labelsRelations = relations(labels, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [labels.workspaceId],
    references: [workspaces.id],
  }),
  issueLabels: many(issueLabels),
}));

// ─── Issues ───────────────────────────────────────────────────────────────────

export const issuesRelations = relations(issues, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [issues.workspaceId],
    references: [workspaces.id],
  }),
  project: one(projects, {
    fields: [issues.projectId],
    references: [projects.id],
  }),
  state: one(states, {
    fields: [issues.stateId],
    references: [states.id],
  }),
  assignee: one(users, {
    fields: [issues.assigneeId],
    references: [users.id],
    relationName: "assignee",
  }),
  creator: one(users, {
    fields: [issues.createdBy],
    references: [users.id],
    relationName: "creator",
  }),
  parent: one(issues, {
    fields: [issues.parentId],
    references: [issues.id],
    relationName: "subTasks",
  }),
  subTasks: many(issues, { relationName: "subTasks" }),
  labels: many(issueLabels),
  comments: many(comments),
  activities: many(activities),
  notifications: many(notifications),
  cycleIssues: many(cycleIssues),
  moduleIssues: many(moduleIssues),
  fileAttachments: many(fileAttachments),
}));

export const issueLabelsRelations = relations(issueLabels, ({ one }) => ({
  issue: one(issues, {
    fields: [issueLabels.issueId],
    references: [issues.id],
  }),
  label: one(labels, {
    fields: [issueLabels.labelId],
    references: [labels.id],
  }),
}));

// ─── Cycles ───────────────────────────────────────────────────────────────────

export const cyclesRelations = relations(cycles, ({ one, many }) => ({
  project: one(projects, {
    fields: [cycles.projectId],
    references: [projects.id],
  }),
  cycleIssues: many(cycleIssues),
}));

export const cycleIssuesRelations = relations(cycleIssues, ({ one }) => ({
  cycle: one(cycles, {
    fields: [cycleIssues.cycleId],
    references: [cycles.id],
  }),
  issue: one(issues, {
    fields: [cycleIssues.issueId],
    references: [issues.id],
  }),
}));

// ─── Modules ──────────────────────────────────────────────────────────────────

export const projectModulesRelations = relations(
  projectModules,
  ({ one, many }) => ({
    project: one(projects, {
      fields: [projectModules.projectId],
      references: [projects.id],
    }),
    moduleIssues: many(moduleIssues),
  }),
);

export const moduleIssuesRelations = relations(moduleIssues, ({ one }) => ({
  module: one(projectModules, {
    fields: [moduleIssues.moduleId],
    references: [projectModules.id],
  }),
  issue: one(issues, {
    fields: [moduleIssues.issueId],
    references: [issues.id],
  }),
}));

// ─── Comments ─────────────────────────────────────────────────────────────────

export const commentsRelations = relations(comments, ({ one, many }) => ({
  issue: one(issues, {
    fields: [comments.issueId],
    references: [issues.id],
  }),
  user: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),
  fileAttachments: many(fileAttachments),
}));

// ─── Activities ───────────────────────────────────────────────────────────────

export const activitiesRelations = relations(activities, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [activities.workspaceId],
    references: [workspaces.id],
  }),
  project: one(projects, {
    fields: [activities.projectId],
    references: [projects.id],
  }),
  issue: one(issues, {
    fields: [activities.issueId],
    references: [issues.id],
  }),
  actor: one(users, {
    fields: [activities.actorId],
    references: [users.id],
  }),
}));

// ─── Notifications ────────────────────────────────────────────────────────────

export const notificationsRelations = relations(notifications, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [notifications.workspaceId],
    references: [workspaces.id],
  }),
  recipient: one(users, {
    fields: [notifications.recipientId],
    references: [users.id],
    relationName: "recipient",
  }),
  actor: one(users, {
    fields: [notifications.actorId],
    references: [users.id],
    relationName: "actor",
  }),
  issue: one(issues, {
    fields: [notifications.issueId],
    references: [issues.id],
  }),
}));

// ─── Files ────────────────────────────────────────────────────────────────────

export const fileAttachmentsRelations = relations(
  fileAttachments,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [fileAttachments.workspaceId],
      references: [workspaces.id],
    }),
    issue: one(issues, {
      fields: [fileAttachments.issueId],
      references: [issues.id],
    }),
    comment: one(comments, {
      fields: [fileAttachments.commentId],
      references: [comments.id],
    }),
    uploader: one(users, {
      fields: [fileAttachments.uploadedBy],
      references: [users.id],
    }),
  }),
);

// ─── Saved Views ──────────────────────────────────────────────────────────────

export const savedViewsRelations = relations(savedViews, ({ one }) => ({
  project: one(projects, {
    fields: [savedViews.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [savedViews.userId],
    references: [users.id],
  }),
}));

// ─── Webhooks ─────────────────────────────────────────────────────────────────

export const webhookEndpointsRelations = relations(
  webhookEndpoints,
  ({ one, many }) => ({
    workspace: one(workspaces, {
      fields: [webhookEndpoints.workspaceId],
      references: [workspaces.id],
    }),
    deliveries: many(webhookDeliveries),
  }),
);

export const webhookDeliveriesRelations = relations(
  webhookDeliveries,
  ({ one }) => ({
    endpoint: one(webhookEndpoints, {
      fields: [webhookDeliveries.endpointId],
      references: [webhookEndpoints.id],
    }),
  }),
);

// ─── Audit ────────────────────────────────────────────────────────────────────

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [auditLogs.workspaceId],
    references: [workspaces.id],
  }),
  actor: one(users, {
    fields: [auditLogs.actorId],
    references: [users.id],
  }),
}));
