import { Store } from "@tanstack/store";
import { useStore } from "@tanstack/react-store";

// ─── State Shape ──────────────────────────────────────────────────────────────

// Subset of IssueFilters — excludes pagination fields (page/limit) which are
// URL-driven, not store-driven. Ephemeral: cleared on navigation, not persisted.
export interface ActiveFilters {
  stateId?: string;
  priority?: string;
  assigneeId?: string;
  labelIds?: string[];
  dueDateFrom?: string;
  dueDateTo?: string;
  search?: string;
  parentId?: string | null;
}

interface FiltersState {
  // Keyed by projectId — each project view has independent filter state
  byProject: Record<string, ActiveFilters>;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const filtersStore = new Store<FiltersState>({
  byProject: {},
});

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useFiltersStore<T>(selector: (state: FiltersState) => T): T {
  return useStore(filtersStore, selector);
}

// ─── Actions ──────────────────────────────────────────────────────────────────

export const filtersActions = {
  setProjectFilters: (projectId: string, filters: ActiveFilters) =>
    filtersStore.setState((s) => ({
      ...s,
      byProject: { ...s.byProject, [projectId]: filters },
    })),
  patchProjectFilters: (projectId: string, patch: Partial<ActiveFilters>) =>
    filtersStore.setState((s) => ({
      ...s,
      byProject: {
        ...s.byProject,
        [projectId]: { ...s.byProject[projectId], ...patch },
      },
    })),
  clearProjectFilters: (projectId: string) =>
    filtersStore.setState((s) => {
      const byProject = { ...s.byProject };
      delete byProject[projectId];
      return { ...s, byProject };
    }),
  clearAllFilters: () =>
    filtersStore.setState((s) => ({ ...s, byProject: {} })),
};
