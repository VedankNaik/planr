import { Store } from "@tanstack/store";
import { useStore } from "@tanstack/react-store";

// ─── State Shape ──────────────────────────────────────────────────────────────

interface SelectionState {
  // Set of selected issue IDs — drives bulk action bar visibility and bulk ops
  selectedIssueIds: Set<string>;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const selectionStore = new Store<SelectionState>({
  selectedIssueIds: new Set<string>(),
});

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useSelectionStore<T>(
  selector: (state: SelectionState) => T,
): T {
  return useStore(selectionStore, selector);
}

// ─── Derived convenience hooks ────────────────────────────────────────────────

export function useIsIssueSelected(issueId: string): boolean {
  return useStore(selectionStore, (s) => s.selectedIssueIds.has(issueId));
}

export function useSelectionCount(): number {
  return useStore(selectionStore, (s) => s.selectedIssueIds.size);
}

export function useSelectedIssueIds(): string[] {
  return useStore(selectionStore, (s) => [...s.selectedIssueIds]);
}

// ─── Actions ──────────────────────────────────────────────────────────────────

export const selectionActions = {
  selectIssue: (id: string) =>
    selectionStore.setState((s) => ({
      ...s,
      selectedIssueIds: new Set([...s.selectedIssueIds, id]),
    })),
  deselectIssue: (id: string) =>
    selectionStore.setState((s) => {
      const next = new Set(s.selectedIssueIds);
      next.delete(id);
      return { ...s, selectedIssueIds: next };
    }),
  toggleIssue: (id: string) =>
    selectionStore.setState((s) => {
      const next = new Set(s.selectedIssueIds);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return { ...s, selectedIssueIds: next };
    }),
  selectAll: (ids: string[]) =>
    selectionStore.setState((s) => ({
      ...s,
      selectedIssueIds: new Set(ids),
    })),
  clearSelection: () =>
    selectionStore.setState((s) => ({
      ...s,
      selectedIssueIds: new Set(),
    })),
};
