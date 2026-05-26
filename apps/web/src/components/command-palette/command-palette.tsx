// ─── Command Palette ──────────────────────────────────────────────────────────
//
// Global Cmd+K command palette — search issues, navigate, run actions.
//
// Groups:
//   Recent   — last 5 navigated items from localStorage
//   Issues   — live search via TanStack DB (shows when query ≥ 1 char)
//   Projects — all workspace projects (always visible)
//   Navigate — static pages: Dashboard, My Issues, Notifications, Settings
//   Actions  — Create Issue, Theme toggle, Invite Member

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import type { IssueRow, ProjectRow } from "@/lib/db";
import {
  LayoutDashboard,
  CheckSquare2,
  Bell,
  Settings,
  Users,
  FolderKanban,
  Plus,
  Sun,
  Moon,
  Monitor,
  Hash,
} from "lucide-react";
import {
  CommandDialog,
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useUiStore, uiActions } from "@/stores/ui.store";
import { useDb } from "@/hooks/use-db";
import { useTheme } from "@/hooks/use-theme";
import { ROUTES } from "@/lib/routes";
import type { Theme } from "@/lib/theme-context";

// ─── Types ────────────────────────────────────────────────────────────────────

type RecentCommandType = "issue" | "project" | "page";

interface RecentCommand {
  id: string;
  label: string;
  type: RecentCommandType;
  href: string;
}

// ─── localStorage helpers ─────────────────────────────────────────────────────

const RECENT_KEY = "planr:recent-commands";
const RECENT_MAX = 5;

function isValidRecentCommand(item: unknown): item is RecentCommand {
  return (
    typeof item === "object" &&
    item !== null &&
    "id" in item &&
    typeof (item as Record<string, unknown>).id === "string" &&
    "label" in item &&
    typeof (item as Record<string, unknown>).label === "string" &&
    "type" in item &&
    ["issue", "project", "page"].includes(
      (item as Record<string, unknown>).type as string,
    ) &&
    "href" in item &&
    typeof (item as Record<string, unknown>).href === "string"
  );
}

function loadRecentCommands(): RecentCommand[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRecentCommand);
  } catch {
    return [];
  }
}

function saveRecentCommand(cmd: RecentCommand): void {
  const existing = loadRecentCommands().filter((c) => c.id !== cmd.id);
  const updated = [cmd, ...existing].slice(0, RECENT_MAX);
  localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
}

// ─── Theme cycling order ──────────────────────────────────────────────────────

const THEME_CYCLE: Theme[] = ["system", "light", "dark"];

function nextTheme(current: Theme): Theme {
  const idx = THEME_CYCLE.indexOf(current);
  return THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
}

const THEME_ICON: Record<Theme, React.ComponentType<{ className?: string }>> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

const THEME_LABEL: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

// ─── Component ────────────────────────────────────────────────────────────────

export function CommandPalette() {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const [query, setQuery] = useState("");

  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { collections } = useDb();

  // TanStack Router params — workspaceSlug is always present in this layout
  const { workspaceSlug } = useParams({ strict: false }) as {
    workspaceSlug: string;
  };

  // ─── Live queries ────────────────────────────────────────────────────────

  const { data: allIssuesRaw } = useLiveQuery(
    () => collections?.issues ?? null,
    [collections?.issues],
  );
  const allIssues = allIssuesRaw as IssueRow[] | undefined;

  const { data: allProjectsRaw } = useLiveQuery(
    () => collections?.projects ?? null,
    [collections?.projects],
  );
  const allProjects = allProjectsRaw as ProjectRow[] | undefined;

  // ─── Filtered issues ─────────────────────────────────────────────────────

  const filteredIssues = useMemo(() => {
    if (!query || query.trim().length < 1) return [];
    const q = query.toLowerCase();
    return (allIssues ?? [])
      .filter(
        (issue) =>
          issue.title.toLowerCase().includes(q) ||
          issue.sequence_id.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [allIssues, query]);

  // ─── Recent items — read from localStorage when palette opens ───────────
  // Derived from `open` so it refreshes each time the palette is opened
  // without needing a separate state+effect pair.

  const recentItems = useMemo(() => (open ? loadRecentCommands() : []), [open]);

  // ─── Keyboard shortcut registration ─────────────────────────────────────

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        uiActions.openCommandPalette();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // ─── Item select handler ─────────────────────────────────────────────────

  const handleNavigate = useCallback(
    (item: RecentCommand) => {
      saveRecentCommand(item);
      uiActions.closeCommandPalette();
      void router.navigate({ to: item.href as never });
    },
    [router],
  );

  const handleIssueSelect = useCallback(
    (issueId: string, title: string, projectId: string) => {
      const item: RecentCommand = {
        id: issueId,
        label: title,
        type: "issue",
        href: ROUTES.issueDetail,
      };
      saveRecentCommand(item);
      uiActions.closeCommandPalette();
      void router.navigate({
        to: ROUTES.issueDetail,
        params: { workspaceSlug, projectId, issueId },
      });
    },
    [router, workspaceSlug],
  );

  const handleProjectSelect = useCallback(
    (projectId: string, name: string) => {
      const item: RecentCommand = {
        id: projectId,
        label: name,
        type: "project",
        href: ROUTES.project,
      };
      saveRecentCommand(item);
      uiActions.closeCommandPalette();
      void router.navigate({
        to: ROUTES.project,
        params: { workspaceSlug, projectId },
      });
    },
    [router, workspaceSlug],
  );

  const handleThemeToggle = useCallback(() => {
    setTheme(nextTheme(theme));
    uiActions.closeCommandPalette();
  }, [theme, setTheme]);

  const handleCreateIssue = useCallback(() => {
    uiActions.closeCommandPalette();
    void router.navigate({ to: ROUTES.projects, params: { workspaceSlug } });
  }, [router, workspaceSlug]);

  const handleInviteMember = useCallback(() => {
    const item: RecentCommand = {
      id: "settings-members",
      label: "Settings: Members",
      type: "page",
      href: ROUTES.settingsMembers,
    };
    saveRecentCommand(item);
    uiActions.closeCommandPalette();
    void router.navigate({
      to: ROUTES.settingsMembers,
      params: { workspaceSlug },
    });
  }, [router, workspaceSlug]);

  // Static navigation items
  const navItems: Array<{
    id: string;
    label: string;
    to: string;
    icon: React.ComponentType<{ className?: string }>;
    shortcut?: string;
  }> = [
    {
      id: "nav-dashboard",
      label: "Dashboard",
      to: ROUTES.workspace,
      icon: LayoutDashboard,
    },
    {
      id: "nav-my-issues",
      label: "My Issues",
      to: ROUTES.myIssues,
      icon: CheckSquare2,
    },
    {
      id: "nav-notifications",
      label: "Notifications",
      to: ROUTES.notifications,
      icon: Bell,
    },
    {
      id: "nav-settings",
      label: "Settings",
      to: ROUTES.settings,
      icon: Settings,
    },
  ];

  const NextThemeIcon = THEME_ICON[nextTheme(theme)];
  const nextThemeLabel = THEME_LABEL[nextTheme(theme)];

  return (
    <CommandDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          uiActions.closeCommandPalette();
          setQuery("");
        }
      }}
    >
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Search issues, projects, pages..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>

          {/* ── Recent items ───────────────────────────────────────────── */}
          {recentItems.length > 0 && (
            <>
              <CommandGroup heading="Recent">
                {recentItems.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={`recent-${item.id}`}
                    onSelect={() => handleNavigate(item)}
                  >
                    {item.type === "issue" && (
                      <Hash className="text-muted-foreground" />
                    )}
                    {item.type === "project" && (
                      <FolderKanban className="text-muted-foreground" />
                    )}
                    {item.type === "page" && (
                      <LayoutDashboard className="text-muted-foreground" />
                    )}
                    <span>{item.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
            </>
          )}

          {/* ── Issues (search only) ────────────────────────────────────── */}
          {filteredIssues.length > 0 && (
            <>
              <CommandGroup heading="Issues">
                {filteredIssues.map((issue) => (
                  <CommandItem
                    key={issue.id}
                    value={`issue-${issue.id}`}
                    onSelect={() =>
                      handleIssueSelect(issue.id, issue.title, issue.project_id)
                    }
                  >
                    <Hash className="text-muted-foreground" />
                    <span className="text-muted-foreground text-xs tabular-nums">
                      {issue.sequence_id}
                    </span>
                    <span className="truncate">{issue.title}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
            </>
          )}

          {/* ── Projects ────────────────────────────────────────────────── */}
          {(allProjects ?? []).length > 0 && (
            <>
              <CommandGroup heading="Projects">
                {(allProjects ?? []).map((project) => (
                  <CommandItem
                    key={project.id}
                    value={`project-${project.id}-${project.name}`}
                    onSelect={() =>
                      handleProjectSelect(project.id, project.name)
                    }
                  >
                    <FolderKanban className="text-muted-foreground" />
                    <span>{project.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {project.identifier}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
            </>
          )}

          {/* ── Navigation ──────────────────────────────────────────────── */}
          <CommandGroup heading="Navigate">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={item.id}
                  value={`nav-${item.id}-${item.label}`}
                  onSelect={() => {
                    const recent: RecentCommand = {
                      id: item.id,
                      label: item.label,
                      type: "page",
                      href: item.to,
                    };
                    saveRecentCommand(recent);
                    uiActions.closeCommandPalette();
                    void router.navigate({
                      to: item.to as never,
                      params: { workspaceSlug } as never,
                    });
                  }}
                >
                  <Icon className="text-muted-foreground" />
                  <span>{item.label}</span>
                  {item.shortcut && (
                    <CommandShortcut>{item.shortcut}</CommandShortcut>
                  )}
                </CommandItem>
              );
            })}
          </CommandGroup>

          <CommandSeparator />

          {/* ── Actions ─────────────────────────────────────────────────── */}
          <CommandGroup heading="Actions">
            <CommandItem
              value="action-create-issue"
              onSelect={handleCreateIssue}
            >
              <Plus className="text-muted-foreground" />
              <span>Create Issue</span>
            </CommandItem>

            <CommandItem
              value="action-toggle-theme"
              onSelect={handleThemeToggle}
            >
              <NextThemeIcon className="text-muted-foreground" />
              <span>Switch to {nextThemeLabel} Theme</span>
            </CommandItem>

            <CommandItem
              value="action-invite-member"
              onSelect={handleInviteMember}
            >
              <Users className="text-muted-foreground" />
              <span>Invite Member</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
