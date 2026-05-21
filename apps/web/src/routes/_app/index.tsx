// Root index under the _app auth guard — URL "/".
// Fetches the user's workspaces via TanStack Query (ts-rest), then redirects to:
//   - /onboarding          if the user has no workspaces yet
//   - /$lastWorkspaceSlug  if a previously visited slug is still valid
//   - /$firstWorkspaceSlug otherwise

import { createFileRoute, redirect } from "@tanstack/react-router";
import { api } from "@/lib/api-client";
import { queryClient } from "@/providers/query-provider";
import { workspaceStore } from "@/stores/workspace.store";

export const Route = createFileRoute("/_app/")({
  loader: async () => {
    const result = await api.workspaces.list.fetchQuery(queryClient, [
      "workspaces",
    ]);
    const workspaces = result.status === 200 ? result.body : [];

    if (!workspaces.length) {
      throw redirect({ to: "/onboarding" });
    }

    const lastSlug = workspaceStore.state.lastWorkspaceSlug;
    const slugExists = workspaces.some((w) => w.slug === lastSlug);
    const slug = slugExists ? lastSlug! : workspaces[0].slug;

    throw redirect({ to: "/$workspaceSlug", params: { workspaceSlug: slug } });
  },
  component: () => null,
});
