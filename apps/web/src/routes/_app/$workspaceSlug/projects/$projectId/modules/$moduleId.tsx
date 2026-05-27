import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/modules/$moduleId",
)({
  component: ModuleDetailPage,
});

function ModuleDetailPage() {
  const { moduleId } = Route.useParams();
  return (
    <main className="p-6">
      <h1>Module — {moduleId}</h1>
      {/* TODO: module issues, progress */}
    </main>
  );
}
