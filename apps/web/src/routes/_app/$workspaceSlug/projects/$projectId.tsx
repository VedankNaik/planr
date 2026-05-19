// Layout route for /$workspaceSlug/projects/$projectId.
// Wraps board, list, cycles, modules, settings routes.
// TODO Task 24: loader to prefetch project data (name, states, members).

import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId",
)({
  component: () => <Outlet />,
});
