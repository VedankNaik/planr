import { Store } from "@tanstack/store";
import { useStore } from "@tanstack/react-store";

// ─── Persistence ──────────────────────────────────────────────────────────────

const STORAGE_KEY = "planr:last-workspace-slug";

function readPersistedSlug(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

// ─── State Shape ──────────────────────────────────────────────────────────────

interface WorkspaceUiState {
  // Last visited workspace slug — persisted so the app can redirect immediately
  // on load before the BA session round-trip completes.
  lastWorkspaceSlug: string | null;
  // Active workspace ID — set synchronously when a workspace route mounts so
  // DatabaseProvider has it immediately without waiting for BA session re-fetch.
  activeWorkspaceId: string | null;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const workspaceStore = new Store<WorkspaceUiState>({
  lastWorkspaceSlug: readPersistedSlug(),
  activeWorkspaceId: null,
});

// Persist every change to localStorage
workspaceStore.subscribe(() => {
  const { lastWorkspaceSlug } = workspaceStore.state;
  try {
    if (lastWorkspaceSlug) {
      localStorage.setItem(STORAGE_KEY, lastWorkspaceSlug);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // SSR / private-browsing environments — ignore
  }
});

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useWorkspaceStore<T>(
  selector: (state: WorkspaceUiState) => T,
): T {
  return useStore(workspaceStore, selector);
}

// ─── Actions ──────────────────────────────────────────────────────────────────

export const workspaceActions = {
  setLastWorkspaceSlug: (slug: string | null) =>
    workspaceStore.setState((s) => ({ ...s, lastWorkspaceSlug: slug })),
  setActiveWorkspaceId: (id: string | null) =>
    workspaceStore.setState((s) => ({ ...s, activeWorkspaceId: id })),
};
