import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/labels")({
  component: LabelsSettingsPage,
});

function LabelsSettingsPage() {
  return (
    <main className="p-6">
      <h1>Labels</h1>
      {/* TODO: label CRUD, color picker */}
    </main>
  );
}
