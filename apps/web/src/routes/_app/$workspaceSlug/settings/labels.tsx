import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/labels")({
  component: LabelsSettingsPage,
});

function LabelsSettingsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Labels</h1>
      {/* TODO: label CRUD, color picker */}
    </main>
  );
}
