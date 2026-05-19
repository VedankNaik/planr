import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/cycles/$cycleId",
)({
  component: CycleDetailPage,
});

function CycleDetailPage() {
  const { cycleId } = Route.useParams();
  return (
    <main style={{ padding: 24 }}>
      <h1>Cycle — {cycleId}</h1>
      {/* TODO: cycle issues, burndown chart, progress */}
    </main>
  );
}
