import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/$workspaceSlug/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Notifications</h1>
      {/* TODO Task 38: notification inbox, mark read, mark all read */}
    </main>
  );
}
