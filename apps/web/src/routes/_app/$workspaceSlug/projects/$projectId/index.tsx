import { createFileRoute } from "@tanstack/react-router";
import { KanbanBoard } from "@/components/kanban/kanban-board";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/",
)({
  component: ProjectBoardPage,
});

function ProjectBoardPage() {
  const { projectId, workspaceSlug } = Route.useParams();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <KanbanBoard projectId={projectId} workspaceSlug={workspaceSlug} />
    </div>
  );
}
