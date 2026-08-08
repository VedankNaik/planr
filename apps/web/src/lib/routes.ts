// Route path constants for use with TanStack Router's <Link to={...}>.
//
// Use these with `params` — don't resolve the params here.
// This preserves TanStack Router's param type checking:
//
//   <Link to={ROUTES.workspace} params={{ workspaceSlug }} />
//   ↑ TypeScript validates that `workspaceSlug` param is required
//
// Resolving params early (e.g. `/${slug}/projects`) would lose that safety.

export const ROUTES = {
  // Auth — pathless _auth layout strips the prefix, URLs are /login etc.
  login: "/login",
  register: "/register",
  acceptInvite: "/accept-invite",

  // Onboarding — shown to new users before they have a workspace
  onboarding: "/onboarding",

  // Workspace — pathless _app layout strips /_app, URLs start with /$workspaceSlug
  workspace: "/$workspaceSlug",
  myIssues: "/$workspaceSlug/my-issues",
  notifications: "/$workspaceSlug/notifications",

  // Projects
  projects: "/$workspaceSlug/projects",
  // Trailing slash targets the index child route ($projectId/index.tsx) directly,
  // avoiding a TanStack Router dev-mode round-trip warning caused by pointing
  // "to" at the layout route when the URL actually resolves to the index.
  project: "/$workspaceSlug/projects/$projectId/",
  projectList: "/$workspaceSlug/projects/$projectId/list",
  projectSettings: "/$workspaceSlug/projects/$projectId/settings",
  issueDetail: "/$workspaceSlug/projects/$projectId/issues/$issueId",
  cycle: "/$workspaceSlug/projects/$projectId/cycles/$cycleId",
  module: "/$workspaceSlug/projects/$projectId/modules/$moduleId",

  // Workspace settings
  settings: "/$workspaceSlug/settings",
  settingsMembers: "/$workspaceSlug/settings/members",
  settingsLabels: "/$workspaceSlug/settings/labels",
  settingsWebhooks: "/$workspaceSlug/settings/webhooks",
  settingsBilling: "/$workspaceSlug/settings/billing",
} as const;
