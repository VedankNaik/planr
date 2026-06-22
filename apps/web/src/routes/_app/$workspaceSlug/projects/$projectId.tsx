// Layout route for /$workspaceSlug/projects/$projectId.
// Wraps board, list, cycles, modules, settings routes.
// Loader prefetches project metadata, states, and members into QueryClient
// so child routes (board, list, settings) can read from cache instantly.

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { BulkActionBar } from "@/components/bulk-actions/bulk-action-bar";
import { api } from "@/lib/api-client";
import { queryClient } from "@/providers/query-provider";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId",
)({
  loader: async ({ params }) => {
    const { workspaceSlug, projectId } = params;

    const [projectResult] = await Promise.all([
      api.projects.get.fetchQuery(queryClient, ["project", projectId], {
        params: { workspaceSlug, projectId },
      }),
      // Prefetch states and members in parallel — cached for child routes
      api.projects.listStates.fetchQuery(
        queryClient,
        ["project-states", projectId],
        { params: { workspaceSlug, projectId } },
      ),
      api.projects.listMembers.fetchQuery(
        queryClient,
        ["project-members", projectId],
        { params: { workspaceSlug, projectId } },
      ),
    ]);

    if (projectResult.status !== 200) {
      throw redirect({ to: "/$workspaceSlug", params: { workspaceSlug } });
    }

    return { project: projectResult.body };
  },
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
