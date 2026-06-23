// ─── TanStack DB Collections ──────────────────────────────────────────────────
//
// Each collection is backed by an ElectricSQL shape streamed through our
// NestJS auth proxy (/sync/shapes/*). The proxy validates the session cookie,
// injects the WHERE clause server-side, and pipes the Electric SSE stream back.
//
// Collection design:
//   - Workspace-scoped: createWorkspaceCollections(workspaceId)
//     Issues, projects, members, labels, activities, notifications,
//     comments, issue_labels, cycle_issues, module_issues
//   - Project-scoped: createProjectCollections(projectId, workspaceId, userId)
//     States, project_members, cycles, modules, saved_views
//
// Mutation handlers (onInsert/onUpdate/onDelete) are wired in Task 24 once
// the ts-rest client is set up. Collections are read-only until then.
//
// Row types use snake_case to match the raw Postgres column names that
// ElectricSQL streams to the client.

import { createCollection } from "@tanstack/react-db";
import { electricCollectionOptions } from "@tanstack/electric-db-collection";
import type { Row } from "@electric-sql/client";

// ─── Auth-aware fetch client ──────────────────────────────────────────────────
// In dev the Vite proxy forwards /sync/* → http://localhost:3000/sync/* (same
// origin, no CORS). In prod VITE_SYNC_URL is set to the backend origin so the
// requests still include credentials cross-origin.

const authFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "include" });

// ─── Shape URL helper ─────────────────────────────────────────────────────────
// Electric SDK requires an absolute URL — relative paths fail with `new URL()`.
// In dev: VITE_SYNC_URL is empty, so fall back to window.location.origin
// (http://localhost:5173). Vite proxy then forwards /sync/* → localhost:3000.
// In prod: VITE_SYNC_URL is set to the backend origin (e.g. https://api.planr.app).
function shapeUrl(shape: string): string {
  const base = import.meta.env.VITE_SYNC_URL || window.location.origin;
  return `${base}/sync/shapes/${shape}`;
}

// ─── Row types (Postgres snake_case column names as returned by Electric) ─────

export interface IssueRow extends Row {
  id: string;
  workspace_id: string;
  project_id: string;
  sequence_id: string;
  title: string;
  description: string | null;
  state_id: string | null;
  priority: "urgent" | "high" | "medium" | "low" | "none";
  assignee_id: string | null;
  position: number;
  due_date: string | null;
  estimate: number | null;
  completed_at: string | null;
  parent_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectRow extends Row {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  identifier: string;
  logo_url: string | null;
  status: "active" | "archived" | "paused";
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMemberRow extends Row {
  id: string;
  workspace_id: string;
  user_id: string;
  role: "owner" | "admin" | "member";
  joined_at: string;
}

export interface LabelRow extends Row {
  id: string;
  workspace_id: string;
  project_id: string | null;
  name: string;
  color: string;
}

export interface ActivityRow extends Row {
  id: string;
  workspace_id: string;
  project_id: string | null;
  issue_id: string | null;
  actor_id: string;
  verb: string;
  object_type: string;
  object_id: string;
  // Electric streams jsonb as JSON-encoded strings — parse with JSON.parse() when consuming
  old_value: string | null;
  new_value: string | null;
  metadata: string | null;
  created_at: string;
}

export interface NotificationRow extends Row {
  id: string;
  workspace_id: string;
  recipient_id: string;
  actor_id: string | null;
  type: string;
  issue_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface CommentRow extends Row {
  id: string;
  workspace_id: string;
  issue_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

// Junction tables — no `id` column; composite key used in getKey
export interface IssueLabelRow extends Row {
  workspace_id: string;
  issue_id: string;
  label_id: string;
}

export interface CycleIssueRow extends Row {
  workspace_id: string;
  cycle_id: string;
  issue_id: string;
}

export interface ModuleIssueRow extends Row {
  workspace_id: string;
  module_id: string;
  issue_id: string;
}

// Project-scoped row types

export interface StateRow extends Row {
  id: string;
  project_id: string;
  name: string;
  color: string;
  type: "backlog" | "unstarted" | "started" | "completed" | "cancelled";
  position: number;
  is_default: boolean;
}

export interface ProjectMemberRow extends Row {
  id: string;
  project_id: string;
  user_id: string;
  role: "owner" | "admin" | "member" | "viewer";
  joined_at: string;
}

export interface CycleRow extends Row {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  status: "draft" | "active" | "completed";
  created_at: string;
}

export interface ProjectModuleRow extends Row {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  status: "backlog" | "in_progress" | "paused" | "completed" | "cancelled";
  start_date: string | null;
  target_date: string | null;
  created_at: string;
}

export interface SavedViewRow extends Row {
  id: string;
  project_id: string;
  user_id: string;
  name: string;
  // Electric streams jsonb as a JSON-encoded string — parse with IssueFiltersSchema when consuming
  filters: string | null;
}

// ─── Workspace-scoped collection factory ─────────────────────────────────────
// Creates one collection per synced workspace table. Call this once per
// workspace and memoize the result — collections are singletons.

export function createWorkspaceCollections(workspaceId: string) {
  const params = { workspaceId };

  const issues = createCollection(
    electricCollectionOptions<IssueRow>({
      id: `${workspaceId}:issues`,
      shapeOptions: {
        url: shapeUrl("issues"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const projects = createCollection(
    electricCollectionOptions<ProjectRow>({
      id: `${workspaceId}:projects`,
      shapeOptions: {
        url: shapeUrl("projects"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const workspaceMembers = createCollection(
    electricCollectionOptions<WorkspaceMemberRow>({
      id: `${workspaceId}:workspace-members`,
      shapeOptions: {
        url: shapeUrl("workspace-members"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const labels = createCollection(
    electricCollectionOptions<LabelRow>({
      id: `${workspaceId}:labels`,
      shapeOptions: {
        url: shapeUrl("labels"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const activities = createCollection(
    electricCollectionOptions<ActivityRow>({
      id: `${workspaceId}:activities`,
      shapeOptions: {
        url: shapeUrl("activities"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const notifications = createCollection(
    electricCollectionOptions<NotificationRow>({
      id: `${workspaceId}:notifications`,
      shapeOptions: {
        url: shapeUrl("notifications"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const comments = createCollection(
    electricCollectionOptions<CommentRow>({
      id: `${workspaceId}:comments`,
      shapeOptions: {
        url: shapeUrl("comments"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const issueLabels = createCollection(
    electricCollectionOptions<IssueLabelRow>({
      id: `${workspaceId}:issue-labels`,
      shapeOptions: {
        url: shapeUrl("issue-labels"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => `${row.issue_id}:${row.label_id}`,
    }),
  );

  const cycleIssues = createCollection(
    electricCollectionOptions<CycleIssueRow>({
      id: `${workspaceId}:cycle-issues`,
      shapeOptions: {
        url: shapeUrl("cycle-issues"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => `${row.cycle_id}:${row.issue_id}`,
    }),
  );

  const moduleIssues = createCollection(
    electricCollectionOptions<ModuleIssueRow>({
      id: `${workspaceId}:module-issues`,
      shapeOptions: {
        url: shapeUrl("module-issues"),
        params,
        fetchClient: authFetch,
      },
      getKey: (row) => `${row.module_id}:${row.issue_id}`,
    }),
  );

  return {
    issues,
    projects,
    workspaceMembers,
    labels,
    activities,
    notifications,
    comments,
    issueLabels,
    cycleIssues,
    moduleIssues,
  };
}

// ─── Project-scoped collection factory ───────────────────────────────────────
// Creates collections scoped to a single project. Use inside a project route
// context — memoize on projectId so collections aren't recreated on each render.

export function createProjectCollections(
  projectId: string,
  workspaceId: string,
  userId: string,
) {
  const states = createCollection(
    electricCollectionOptions<StateRow>({
      id: `${projectId}:states`,
      shapeOptions: {
        url: shapeUrl("states"),
        params: { projectId },
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const projectMembers = createCollection(
    electricCollectionOptions<ProjectMemberRow>({
      id: `${projectId}:project-members`,
      shapeOptions: {
        url: shapeUrl("project-members"),
        params: { projectId },
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const cycles = createCollection(
    electricCollectionOptions<CycleRow>({
      id: `${projectId}:cycles`,
      shapeOptions: {
        url: shapeUrl("cycles"),
        params: { projectId },
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const modules = createCollection(
    electricCollectionOptions<ProjectModuleRow>({
      id: `${projectId}:modules`,
      shapeOptions: {
        url: shapeUrl("modules"),
        params: { projectId },
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  const savedViews = createCollection(
    electricCollectionOptions<SavedViewRow>({
      id: `${projectId}:${userId}:saved-views`,
      shapeOptions: {
        url: shapeUrl("saved-views"),
        // Proxy injects userId into the WHERE clause server-side
        params: { projectId },
        fetchClient: authFetch,
      },
      getKey: (row) => row.id,
    }),
  );

  return {
    states,
    projectMembers,
    cycles,
    modules,
    savedViews,
    // Expose scope params for debugging / reference
    _projectId: projectId,
    _workspaceId: workspaceId,
    _userId: userId,
  };
}

// ─── Exported collection types ────────────────────────────────────────────────

export type WorkspaceCollections = ReturnType<
  typeof createWorkspaceCollections
>;
export type ProjectCollections = ReturnType<typeof createProjectCollections>;
