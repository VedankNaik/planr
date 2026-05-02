// ─── Learning: WorkspaceContext ────────────────────────────────────────────────
//
// Follows vercel-composition-patterns `state-context-interface` rule:
//   { state, actions, meta } interface for dependency injection.
// The Provider is the ONLY place that knows how state is managed — consumers
// only see the interface, not the implementation.
//
// Why separate state/actions/meta?
//   - `state`: what is true right now (reactive)
//   - `actions`: what you can do (stable references — memoized)
//   - `meta`: loading/error signals consumers may need to show UI
//
// React 19: `use(WorkspaceContext)` instead of `useContext(WorkspaceContext)`.
// `use()` can be called conditionally and will work in Server Components.
// React 19 also allows `<Context value={...}>` directly (no `.Provider` needed).
//
// `activeOrganizationId` comes from BA's session.activeOrganizationId column
// (stored in the `sessions` DB table). When the user switches workspaces (Task 8),
// we call `authClient.organization.setActive()` which updates the session row.
// useSession() detects the change and re-renders this provider with the new value.

import { createContext, use, useMemo } from "react";
import type { ReactNode } from "react";
import { authClient, useSession } from "../lib/auth-client";

// ─── Context Interface ────────────────────────────────────────────────────────

interface WorkspaceState {
  activeOrganizationId: string | null | undefined;
}

interface WorkspaceActions {
  // Switch the active workspace; BA updates session.activeOrganizationId server-side
  setActiveWorkspace: (orgId: string) => Promise<void>;
}

interface WorkspaceMeta {
  isPending: boolean;
}

interface WorkspaceContextValue {
  state: WorkspaceState;
  actions: WorkspaceActions;
  meta: WorkspaceMeta;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();

  const activeOrganizationId = session?.session.activeOrganizationId;

  // actions is stable — no deps that change after mount
  const actions: WorkspaceActions = useMemo(
    () => ({
      setActiveWorkspace: async (orgId: string) => {
        await authClient.organization.setActive({ organizationId: orgId });
      },
    }),
    [],
  );

  // Memoize on primitives so consumers only re-render when something meaningful changes
  const value = useMemo(
    () => ({
      state: { activeOrganizationId },
      actions,
      meta: { isPending },
    }),
    [activeOrganizationId, isPending, actions],
  );

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useWorkspace(): WorkspaceContextValue {
  const ctx = use(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return ctx;
}
