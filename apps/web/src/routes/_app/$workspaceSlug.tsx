// Layout route for /$workspaceSlug — renders the sidebar + main content area.
// All workspace routes nest inside this layout.
//
// Workspace guard: verifies the slug from the URL belongs to the user.
// TODO Task 24: query API for workspace by slug; throw notFound() if absent
//   or if the current user is not a member.
//
// Sidebar UI is a minimal placeholder — full sidebar comes in Task 29.
// shadcn/ui components (ResizablePanelGroup, etc.) added in Task 26.

import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { ROUTES } from "../../lib/routes";

export const Route = createFileRoute("/_app/$workspaceSlug")({
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const { workspaceSlug } = Route.useParams();

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <WorkspaceSidebar workspaceSlug={workspaceSlug} />
      <main style={{ flex: 1, overflow: "auto" }}>
        <Outlet />
      </main>
    </div>
  );
}

function WorkspaceSidebar({ workspaceSlug }: { workspaceSlug: string }) {
  return (
    <nav
      style={{
        width: 240,
        borderRight: "1px solid #e5e7eb",
        padding: "16px",
        display: "flex",
        flexDirection: "column",
        gap: "4px",
      }}
    >
      <p style={{ fontWeight: 600, marginBottom: 8 }}>{workspaceSlug}</p>

      <Link to={ROUTES.workspace} params={{ workspaceSlug }}>
        Dashboard
      </Link>
      <Link to={ROUTES.myIssues} params={{ workspaceSlug }}>
        My Issues
      </Link>
      <Link to={ROUTES.projects} params={{ workspaceSlug }}>
        Projects
      </Link>
      <Link to={ROUTES.notifications} params={{ workspaceSlug }}>
        Notifications
      </Link>
      <Link to={ROUTES.settings} params={{ workspaceSlug }}>
        Settings
      </Link>

      {/* TODO Task 29: full sidebar with workspace switcher, project list,
          collapsible sections, user menu, active state highlighting */}
    </nav>
  );
}
