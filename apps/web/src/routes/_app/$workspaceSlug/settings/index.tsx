import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/")({
  component: WorkspaceGeneralSettingsPage,
});

function WorkspaceGeneralSettingsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>General Settings</h1>
      {/* TODO: workspace name, slug, logo, accent color, danger zone */}
    </main>
  );
}
