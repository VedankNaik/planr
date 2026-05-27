import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/billing")({
  component: BillingSettingsPage,
});

function BillingSettingsPage() {
  return (
    <main className="p-6">
      <h1>Billing</h1>
      {/* TODO: plan info, upgrade, payment method */}
    </main>
  );
}
