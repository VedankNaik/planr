/**
 * All valid activity verbs used across Planr.
 *
 * Convention: `<object>.<action>` — always lowercase, dot-separated.
 * Add new verbs here before using them in service code.
 * Reference: docs/ai/conventions/activity.md
 */
export const ActivityVerb = {
  // ── Workspace ───────────────────────────────────────────────────────────────
  WORKSPACE_CREATED: "workspace.created",
  WORKSPACE_MEMBER_INVITED: "workspace.member_invited",
  WORKSPACE_MEMBER_ROLE_CHANGED: "workspace.member_role_changed",
  WORKSPACE_MEMBER_REMOVED: "workspace.member_removed",

  // ── Project ─────────────────────────────────────────────────────────────────
  PROJECT_CREATED: "project.created",
  PROJECT_ARCHIVED: "project.archived",

  // ── Issue ────────────────────────────────────────────────────────────────────
  ISSUE_CREATED: "issue.created",
  ISSUE_UPDATED: "issue.updated",
  ISSUE_DELETED: "issue.deleted",
  ISSUE_ASSIGNED: "issue.assigned",
  ISSUE_STATUS_CHANGED: "issue.status_changed",

  // ── Comment ──────────────────────────────────────────────────────────────────
  COMMENT_CREATED: "comment.created",
  COMMENT_DELETED: "comment.deleted",

  // ── Cycle ────────────────────────────────────────────────────────────────────
  CYCLE_CREATED: "cycle.created",
  CYCLE_UPDATED: "cycle.updated",
  CYCLE_DELETED: "cycle.deleted",
  CYCLE_ISSUE_ADDED: "cycle.issue_added",
  CYCLE_ISSUE_REMOVED: "cycle.issue_removed",

  // ── Module ───────────────────────────────────────────────────────────────────
  MODULE_CREATED: "module.created",
  MODULE_UPDATED: "module.updated",
  MODULE_DELETED: "module.deleted",
  MODULE_ISSUE_ADDED: "module.issue_added",
  MODULE_ISSUE_REMOVED: "module.issue_removed",
} as const;

export type ActivityVerbValue =
  (typeof ActivityVerb)[keyof typeof ActivityVerb];
