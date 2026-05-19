import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/my-issues")({
  component: MyIssuesPage,
});

function MyIssuesPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>My Issues</h1>
      {/* TODO Task 32: cross-project issue list filtered to current user */}
    </main>
  );
}
