// ─── Workspace Layout ─────────────────────────────────────────────────────────
//
// Root layout for all /$workspaceSlug/* routes.
//
// Responsive sidebar:
//   Mobile  (< md / 768px): hidden, MobileTopBar + MobileSidebar Sheet drawer
//   Tablet  (md-lg): aside auto-collapsed (icon-only) on first load
//   Desktop (lg+): aside expanded
//
// TODO Task 24: add workspace guard — query API for slug, throw notFound() if
//   absent or current user is not a member.

import { createFileRoute, Outlet } from "@tanstack/react-router";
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

export const Route = createFileRoute("/_app/$workspaceSlug")({
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const { workspaceSlug } = Route.useParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
