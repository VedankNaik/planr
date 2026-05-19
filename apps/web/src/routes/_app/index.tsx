// Root index under the _app auth guard — URL "/".
// Redirects to the user's last active workspace or to workspace picker.
// activeOrganizationId is a UUID; we need the slug to navigate.
// TODO Task 24: query the API for workspace slug and redirect to /$workspaceSlug.
// For now, redirect to /login as a safe fallback.

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/")({
  beforeLoad: ({ context }) => {
    // Once Task 24 (ts-rest client) is in place: look up the workspace slug
    // for context.auth.session.session.activeOrganizationId, then redirect.
    void context;
    throw redirect({ to: "/login" });
  },
  component: () => null,
});
