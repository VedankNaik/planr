import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/")({
  component: DashboardPage,
});

function DashboardPage() {
  const { workspaceSlug } = Route.useParams();
  return (
    <main style={{ padding: 24 }}>
      <h1>{workspaceSlug} — Dashboard</h1>
      {/* TODO Task 33: charts, activity feed, my issues, cycle progress */}
    </main>
  );
}
