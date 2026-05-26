// ─── KeyboardShortcutsModal ───────────────────────────────────────────────────
//
// Triggered by pressing `?` anywhere in the app (handled by useKeyboardShortcuts).
// Displays all registered shortcuts in a clean grid.

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useUiStore, uiActions } from "@/stores/ui.store";

// ─── Shortcut row data ────────────────────────────────────────────────────────

interface ShortcutEntry {
  keys: string[];
  description: string;
}

interface ShortcutSection {
  title: string;
  shortcuts: ShortcutEntry[];
}

const SHORTCUT_SECTIONS: ShortcutSection[] = [
  {
    title: "Navigation",
    shortcuts: [
      { keys: ["G", "P"], description: "Go to Projects" },
      { keys: ["G", "D"], description: "Go to Dashboard" },
      { keys: ["G", "I"], description: "Go to My Issues" },
    ],
  },
  {
    title: "Actions",
    shortcuts: [
      { keys: ["C"], description: "Create issue (in project context)" },
      { keys: ["E"], description: "Edit issue title (on issue page)" },
      { keys: ["Cmd", "K"], description: "Open command palette" },
      { keys: ["?"], description: "Show keyboard shortcuts" },
      { keys: ["Esc"], description: "Close modal" },
    ],
  },
  {
    title: "Priority (on issue page)",
    shortcuts: [
      { keys: ["1"], description: "Set priority: Urgent" },
      { keys: ["2"], description: "Set priority: High" },
      { keys: ["3"], description: "Set priority: Medium" },
      { keys: ["4"], description: "Set priority: Low" },
    ],
  },
];

// ─── Kbd badge ────────────────────────────────────────────────────────────────

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd
      data-slot="kbd"
      className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1 font-mono text-[11px] font-medium text-muted-foreground"
    >
      {children}
    </kbd>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function KeyboardShortcutsModal() {
  const activeModal = useUiStore((s) => s.activeModal);
  const open = activeModal === "keyboard-shortcuts";

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) uiActions.closeModal();
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>
            Quick reference for all keyboard shortcuts in Planr.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 pt-1">
          {SHORTCUT_SECTIONS.map((section) => (
            <div key={section.title}>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {section.title}
              </p>
              <div className="flex flex-col gap-1.5">
                {section.shortcuts.map((shortcut) => (
                  <div
                    key={shortcut.description}
                    className="flex items-center justify-between gap-4"
                  >
                    <span className="text-sm text-foreground">
                      {shortcut.description}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {shortcut.keys.map((k, i) => (
                        <span key={i} className="flex items-center gap-1">
                          {i > 0 && (
                            <span className="text-[10px] text-muted-foreground">
                              then
                            </span>
                          )}
                          <Kbd>{k}</Kbd>
                        </span>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
