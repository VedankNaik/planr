import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/list",
)({
  component: ProjectListPage,
});

function ProjectListPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>List View</h1>
      {/* TODO Task 32: TanStack Table with virtual rows, inline editing */}
    </main>
  );
}
