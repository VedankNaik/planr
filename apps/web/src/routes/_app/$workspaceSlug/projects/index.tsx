import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/projects/")({
  component: ProjectsListPage,
});

function ProjectsListPage() {
  return (
    <main className="p-6">
      <h1>Projects</h1>
      {/* TODO Task 29+: projects grid with create button */}
    </main>
  );
}
