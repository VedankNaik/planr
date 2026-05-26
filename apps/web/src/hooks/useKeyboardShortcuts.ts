// ─── useKeyboardShortcuts ─────────────────────────────────────────────────────
//
// Global keyboard shortcut handler for the workspace layout.
//
// Shortcuts registered:
//   C           → open create-issue modal (project context only)
//   E           → edit issue title (issue detail context only)
//   1/2/3/4     → set priority Urgent/High/Medium/Low (issue detail context only)
//   Esc         → close active modal / clear selection
//   ?           → show keyboard shortcuts help modal
//   G then P    → navigate to Projects
//   G then D    → navigate to Dashboard
//   G then I    → navigate to My Issues
//
// Cmd+K is intentionally NOT handled here — it is registered in
// CommandPalette and must remain there.

import { useEffect, useRef } from "react";
import { useRouter, useParams } from "@tanstack/react-router";
import { uiActions } from "@/stores/ui.store";
import { ROUTES } from "@/lib/routes";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns true when focus is inside an interactive text element. */
function isInputFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    (el as HTMLElement).isContentEditable
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

interface UseKeyboardShortcutsOptions {
  workspaceSlug: string;
}

export function useKeyboardShortcuts({
  workspaceSlug,
}: UseKeyboardShortcutsOptions): void {
  const router = useRouter();

  // useParams with strict: false — returns undefined for params not in current URL
  const { projectId, issueId } = useParams({ strict: false }) as {
    projectId?: string;
    issueId?: string;
  };

  // "G-mode" ref: when user presses G, a 1.5 s window opens for a second key.
  const gModeRef = useRef(false);
  const gModeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearGMode = () => {
    gModeRef.current = false;
    if (gModeTimerRef.current !== null) {
      clearTimeout(gModeTimerRef.current);
      gModeTimerRef.current = null;
    }
  };

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Skip shortcuts when focus is in an editable element — checked first so
      // G-mode resolution and G-mode entry are both suppressed while typing.
      if (isInputFocused()) return;

      // Never fire shortcuts when Cmd/Ctrl/Alt are held (except for dedicated
      // shortcuts like Cmd+K which live elsewhere).
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key;

      // ── G-mode sequence (G → P/D/I) ─────────────────────────────────────
      if (gModeRef.current) {
        clearGMode();
        switch (key.toLowerCase()) {
          case "p":
            e.preventDefault();
            void router.navigate({
              to: ROUTES.projects,
              params: { workspaceSlug },
            });
            return;
          case "d":
            e.preventDefault();
            void router.navigate({
              to: ROUTES.workspace,
              params: { workspaceSlug },
            });
            return;
          case "i":
            e.preventDefault();
            void router.navigate({
              to: ROUTES.myIssues,
              params: { workspaceSlug },
            });
            return;
          default:
            // Unknown second key — fall through to normal handling
            break;
        }
      }

      switch (key) {
        // ── G: enter sequence mode ───────────────────────────────────────
        case "g":
        case "G": {
          e.preventDefault();
          gModeRef.current = true;
          // Auto-cancel after 1.5 s if no second key arrives
          gModeTimerRef.current = setTimeout(clearGMode, 1500);
          break;
        }

        // ── C: create issue (project context only) ───────────────────────
        case "c":
        case "C": {
          if (!projectId) break;
          e.preventDefault();
          uiActions.openModal("create-issue");
          break;
        }

        // ── E: edit issue title (issue detail context only) ──────────────
        case "e":
        case "E": {
          if (!issueId) break;
          e.preventDefault();
          // Dispatch a custom event that IssueDetail can listen for
          window.dispatchEvent(new CustomEvent("planr:edit-title"));
          break;
        }

        // ── 1–4: set priority (issue detail context only) ────────────────
        case "1": {
          if (!issueId) break;
          e.preventDefault();
          window.dispatchEvent(
            new CustomEvent("planr:set-priority", { detail: "urgent" }),
          );
          break;
        }
        case "2": {
          if (!issueId) break;
          e.preventDefault();
          window.dispatchEvent(
            new CustomEvent("planr:set-priority", { detail: "high" }),
          );
          break;
        }
        case "3": {
          if (!issueId) break;
          e.preventDefault();
          window.dispatchEvent(
            new CustomEvent("planr:set-priority", { detail: "medium" }),
          );
          break;
        }
        case "4": {
          if (!issueId) break;
          e.preventDefault();
          window.dispatchEvent(
            new CustomEvent("planr:set-priority", { detail: "low" }),
          );
          break;
        }

        // ── Esc: close active modal ──────────────────────────────────────
        case "Escape": {
          uiActions.closeModal();
          break;
        }

        // ── ?: show keyboard shortcuts help ──────────────────────────────
        case "?": {
          e.preventDefault();
          uiActions.openModal("keyboard-shortcuts");
          break;
        }

        default:
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      clearGMode();
    };
  }, [router, workspaceSlug, projectId, issueId]);
}
