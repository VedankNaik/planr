import { createFileRoute } from "@tanstack/react-router";
import { KanbanBoard } from "@/components/kanban/kanban-board";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSearchSchema } from "@/components/filters/filter-types";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/",
)({
  validateSearch: FilterSearchSchema,
  component: ProjectBoardPage,
});

function ProjectBoardPage() {
  const { projectId, workspaceSlug } = Route.useParams();
  const search = Route.useSearch();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <FilterBar projectId={projectId} workspaceSlug={workspaceSlug} />
      <KanbanBoard
        projectId={projectId}
        workspaceSlug={workspaceSlug}
        filters={search}
      />
    </div>
  );
}
