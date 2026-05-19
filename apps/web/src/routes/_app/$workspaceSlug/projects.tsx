// Layout route for /$workspaceSlug/projects — wraps all project routes.
// Renders <Outlet /> so nested routes (index, $projectId) inherit this layout.

import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/projects")({
  component: () => <Outlet />,
});
