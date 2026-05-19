import { Store } from "@tanstack/store";
import { useStore } from "@tanstack/react-store";

// ─── State Shape ──────────────────────────────────────────────────────────────

interface UiState {
  sidebarCollapsed: boolean;
  commandPaletteOpen: boolean;
  activeModal: string | null;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const uiStore = new Store<UiState>({
  sidebarCollapsed: false,
  commandPaletteOpen: false,
  activeModal: null,
});

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useUiStore<T>(selector: (state: UiState) => T): T {
  return useStore(uiStore, selector);
}

// ─── Actions ──────────────────────────────────────────────────────────────────

export const uiActions = {
  toggleSidebar: () =>
    uiStore.setState((s) => ({
      ...s,
      sidebarCollapsed: !s.sidebarCollapsed,
    })),
  setSidebarCollapsed: (collapsed: boolean) =>
    uiStore.setState((s) => ({ ...s, sidebarCollapsed: collapsed })),
  openCommandPalette: () =>
    uiStore.setState((s) => ({ ...s, commandPaletteOpen: true })),
  closeCommandPalette: () =>
    uiStore.setState((s) => ({ ...s, commandPaletteOpen: false })),
  openModal: (modalId: string) =>
    uiStore.setState((s) => ({ ...s, activeModal: modalId })),
  closeModal: () => uiStore.setState((s) => ({ ...s, activeModal: null })),
};
