// ─── Workspace Layout ─────────────────────────────────────────────────────────
//
// Root layout for all /$workspaceSlug/* routes.
//
// Responsive sidebar:
//   Mobile  (< md / 768px): hidden, MobileTopBar + MobileSidebar Sheet drawer
//   Tablet  (md-lg): aside auto-collapsed (icon-only) on first load
//   Desktop (lg+): aside expanded
//
// beforeLoad guard: fetches workspace by slug via ts-rest; redirects to "/"
// if the workspace does not exist or the user is not a member.

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  WorkspaceSidebar,
  MobileSidebar,
  MobileTopBar,
} from "@/components/layout/workspace-sidebar";
import { CommandPalette } from "@/components/command-palette/command-palette";
import { KeyboardShortcutsModal } from "@/components/keyboard-shortcuts-modal";
import { CreateIssueModal } from "@/components/create-issue-modal";
import { workspaceActions } from "@/stores/workspace.store";
import { uiActions } from "@/stores/ui.store";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { api } from "@/lib/api-client";
import { queryClient } from "@/providers/query-provider";
import { useWorkspace } from "@/contexts/workspace-context";

export const Route = createFileRoute("/_app/$workspaceSlug")({
  beforeLoad: async ({ params }) => {
    // staleTime: 5 min — avoids a redundant network round-trip on every child
    // route navigation (board → issue, issue → board, etc.).  The workspace
    // data is stable; re-fetching on each click was the root cause of
    // "Page failed to load" when the API returned any non-2xx response.
    const result = await api.workspaces.getBySlug.fetchQuery(
      queryClient,
      ["workspace", params.workspaceSlug],
      { params: { slug: params.workspaceSlug } },
      { staleTime: 5 * 60 * 1000 },
    );
    if (result.status !== 200) {
      throw redirect({ to: "/" });
    }
    // Set synchronously in the store before any component renders so
    // DatabaseBridge has workspaceId on the very first render — no useEffect
    // async gap where collections would be null and dashboard shows 0.
    workspaceActions.setActiveWorkspaceId(result.body.id);
    return { workspace: result.body };
  },
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const { workspaceSlug } = Route.useParams();
  const { workspace } = Route.useRouteContext();
  const { actions: wsActions } = useWorkspace();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Keep the BA activeOrganizationId in sync (used by server-side auth checks).
  useEffect(() => {
    wsActions.setActiveWorkspace(workspace.id);
  }, [workspace.id, wsActions]);

  // Persist slug for instant redirect on next load
  useEffect(() => {
    workspaceActions.setLastWorkspaceSlug(workspaceSlug);
  }, [workspaceSlug]);

  // Global keyboard shortcuts
  useKeyboardShortcuts({ workspaceSlug });

  // Auto-collapse sidebar on tablet; expand on desktop
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  useEffect(() => {
    uiActions.setSidebarCollapsed(!isDesktop);
  }, [isDesktop]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background md:flex-row">
      {/* Desktop sidebar — hidden on mobile */}
      <div className="hidden md:flex">
        <WorkspaceSidebar workspaceSlug={workspaceSlug} />
      </div>

      {/* Mobile: top bar + Sheet drawer */}
      <MobileTopBar
        workspaceSlug={workspaceSlug}
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
      />
      <MobileSidebar
        workspaceSlug={workspaceSlug}
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
      />

      {/* Main content */}
      <main className="flex min-w-0 flex-1 flex-col overflow-auto">
        <Outlet />
      </main>

      {/* Global command palette — Cmd+K */}
      <CommandPalette />

      {/* Keyboard shortcuts help modal — ? */}
      <KeyboardShortcutsModal />

      {/* Create issue modal — C (project context only) */}
      <CreateIssueModal />
    </div>
  );
}
