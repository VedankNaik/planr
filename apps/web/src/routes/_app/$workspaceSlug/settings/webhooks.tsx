import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/webhooks")({
  component: WebhooksSettingsPage,
});

function WebhooksSettingsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Webhooks</h1>
      {/* TODO: webhook endpoints CRUD, delivery history (admin/owner only) */}
    </main>
  );
}
