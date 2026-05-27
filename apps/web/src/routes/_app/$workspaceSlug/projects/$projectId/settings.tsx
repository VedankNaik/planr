import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/settings",
)({
  component: ProjectSettingsPage,
});

function ProjectSettingsPage() {
  return (
    <main className="p-6">
      <h1>Project Settings</h1>
      {/* TODO: project name, identifier, states, members, danger zone */}
    </main>
  );
}
