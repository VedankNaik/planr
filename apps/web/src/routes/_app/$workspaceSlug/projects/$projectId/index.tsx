import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/",
)({
  component: ProjectBoardPage,
});

function ProjectBoardPage() {
  const { projectId } = Route.useParams();
  return (
    <main style={{ padding: 24 }}>
      <h1>Board — {projectId}</h1>
      {/* TODO Task 30: kanban board with dnd-kit, columns per state */}
    </main>
  );
}
