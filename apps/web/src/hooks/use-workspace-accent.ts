import { useEffect } from "react";

/**
 * Sets --workspace-accent CSS variable on <html> from the workspace's
 * stored accent_color (hex string, e.g. "#7c3aed").
 *
 * Call this in the workspace layout route once the workspace is loaded.
 * Pass null/undefined to reset to the default token from index.css.
 */
export function useWorkspaceAccent(accentColor: string | null | undefined) {
  useEffect(() => {
    const root = document.documentElement;
    if (accentColor) {
      root.style.setProperty("--workspace-accent", accentColor);
    } else {
      // Remove inline override — falls back to index.css default
      root.style.removeProperty("--workspace-accent");
    }
    return () => {
      root.style.removeProperty("--workspace-accent");
    };
  }, [accentColor]);
}
