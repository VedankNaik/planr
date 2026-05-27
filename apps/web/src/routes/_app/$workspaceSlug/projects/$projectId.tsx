// Layout route for /$workspaceSlug/projects/$projectId.
// Wraps board, list, cycles, modules, settings routes.
// TODO Task 24: loader to prefetch project data (name, states, members).

import { createFileRoute, Outlet } from "@tanstack/react-router";
import { BulkActionBar } from "@/components/bulk-actions/bulk-action-bar";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId",
)({
  component: ProjectLayout,
});

function ProjectLayout() {
  const { workspaceSlug, projectId } = Route.useParams();

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <Outlet />
      <BulkActionBar workspaceSlug={workspaceSlug} projectId={projectId} />
    </div>
  );
}
