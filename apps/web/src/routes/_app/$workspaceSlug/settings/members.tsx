import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/members")({
  component: MembersSettingsPage,
});

function MembersSettingsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Members</h1>
      {/* TODO: member list, invite, role changes, remove */}
    </main>
  );
}
