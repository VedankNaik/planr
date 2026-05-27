// ─── FilterBar ────────────────────────────────────────────────────────────────
//
// Horizontal row of filter pill-buttons for project board/list views.
// Source of truth: URL search params (TanStack Router).
// Filters: state, priority, assignee, label (multi-select), due date range.
// Save View: creates a saved view via REST when filters are active.

import { use, useCallback, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { Filter, X, ChevronDown, BookmarkPlus, Check } from "lucide-react";
import { toast } from "sonner";

import { DatabaseContext } from "@/lib/database-context";
import {
  createProjectCollections,
  type StateRow,
  type LabelRow,
} from "@/lib/db";
import { api } from "@/lib/api-client";
import { useWorkspace } from "@/contexts/workspace-context";
import { useSession } from "@/lib/auth-client";
import type { WorkspaceMember } from "@planr/schemas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

// ─── Types ────────────────────────────────────────────────────────────────────

import type { FilterSearch } from "./filter-types";
export type { FilterSearch };

interface FilterBarProps {
  projectId: string;
  workspaceSlug: string;
}

// ─── Priority config ──────────────────────────────────────────────────────────

const PRIORITY_OPTIONS: {
  value: "urgent" | "high" | "medium" | "low" | "none";
  label: string;
  color: string;
}[] = [
  { value: "urgent", label: "Urgent", color: "text-red-500" },
  { value: "high", label: "High", color: "text-orange-500" },
  { value: "medium", label: "Medium", color: "text-yellow-500" },
  { value: "low", label: "Low", color: "text-blue-500" },
  { value: "none", label: "No Priority", color: "text-muted-foreground" },
];

// ─── Filter pill button ───────────────────────────────────────────────────────

interface FilterPillProps {
  label: string;
  active: boolean;
  count?: number;
  children: ReactNode;
}

function FilterPill({ label, active, count, children }: FilterPillProps) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
              active
                ? "border-primary bg-primary/10 text-primary hover:bg-primary/15"
                : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          />
        }
      >
        <span>{label}</span>
        {active && count != null && count > 0 && (
          <Badge
            variant="secondary"
            className="h-4 min-w-4 rounded-full px-1 py-0 text-[10px] font-bold"
          >
            {count}
          </Badge>
        )}
        <ChevronDown className="size-3 opacity-60" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={4}
        className="w-56 p-0"
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

// ─── Save View dialog (inside a popover) ─────────────────────────────────────

interface SaveViewPopoverProps {
  workspaceSlug: string;
  projectId: string;
  filters: FilterSearch;
  onSaved: () => void;
}

function SaveViewPopover({
  workspaceSlug,
  projectId,
  filters,
  onSaved,
}: SaveViewPopoverProps) {
  const [name, setName] = useState("");
  const { mutate: createView, isPending } = api.savedViews.create.useMutation();

  function handleSave() {
    if (!name.trim()) return;
    createView(
      {
        params: { workspaceSlug, projectId },
        body: {
          name: name.trim(),
          filters: filters as Record<string, unknown>,
        },
      },
      {
        onSuccess: () => {
          toast.success(`View "${name.trim()}" saved`);
          setName("");
          onSaved();
        },
        onError: () => {
          toast.error("Failed to save view. Please try again.");
        },
      },
    );
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-dashed border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
          />
        }
      >
        <BookmarkPlus className="size-3.5" />
        <span>Save view</span>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={4}
        className="w-64"
      >
        <p className="text-xs font-medium text-foreground">
          Save current filters
        </p>
        <p className="text-xs text-muted-foreground">
          Give this filter combination a name to reuse it later.
        </p>
        <div className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="View name…"
            className="h-7 text-xs"
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSave();
            }}
          />
          <Button
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={handleSave}
            disabled={!name.trim() || isPending}
          >
            Save
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ─── FilterBar ────────────────────────────────────────────────────────────────

export function FilterBar({ projectId, workspaceSlug }: FilterBarProps) {
  const dbCtx = use(DatabaseContext);
  const { state: workspaceState } = useWorkspace();
  const { data: session } = useSession();

  const workspaceId = workspaceState.activeOrganizationId;
  const userId = session?.user.id;

  // ── Project-scoped collections ─────────────────────────────────────────────
  const projectCollections = useMemo(() => {
    if (!workspaceId || !userId) return null;
    return createProjectCollections(projectId, workspaceId, userId);
  }, [projectId, workspaceId, userId]);

  // ── Live data ──────────────────────────────────────────────────────────────
  const { data: statesRaw } = useLiveQuery(
    () => projectCollections?.states ?? null,
    [projectCollections?.states],
  );

  const { data: labelsRaw } = useLiveQuery(
    () => dbCtx?.collections?.labels ?? null,
    [dbCtx?.collections?.labels],
  );

  // ── Members via REST (workspace members don't embed user info in Electric) ─
  const { data: membersRes } = api.workspaces.listMembers.useQuery(
    ["workspace-members", workspaceSlug],
    { params: { slug: workspaceSlug } },
  );
  const members: WorkspaceMember[] =
    membersRes?.status === 200 ? membersRes.body : [];

  // ── Derived ────────────────────────────────────────────────────────────────
  const sortedStates = useMemo<StateRow[]>(
    () =>
      [...((statesRaw ?? []) as StateRow[])].sort(
        (a, b) => a.position - b.position,
      ),
    [statesRaw],
  );

  const projectLabels = useMemo<LabelRow[]>(
    () =>
      ((labelsRaw ?? []) as LabelRow[]).filter(
        (l) => l.project_id === projectId || l.project_id === null,
      ),
    [labelsRaw, projectId],
  );

  // ── URL search params ──────────────────────────────────────────────────────
  // Use a broad `from` — the same FilterBar is used in both kanban and list routes
  const search = useSearch({ strict: false }) as FilterSearch;
  const navigate = useNavigate();

  function setFilter<K extends keyof FilterSearch>(
    key: K,
    value: FilterSearch[K] | undefined,
  ) {
    const next = { ...search } as FilterSearch;
    if (value === undefined || value === null) {
      delete next[key];
    } else {
      next[key] = value;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    void navigate({ search: next as any });
  }

  function clearAllFilters() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    void navigate({ search: {} as any });
  }

  // ── Active filter state ────────────────────────────────────────────────────
  const hasActiveFilters =
    !!search.stateId ||
    !!search.priority ||
    !!search.assigneeId ||
    (search.labelIds?.length ?? 0) > 0 ||
    !!search.dueDateFrom ||
    !!search.dueDateTo;

  // ── Helpers ────────────────────────────────────────────────────────────────
  const activeState = sortedStates.find((s) => s.id === search.stateId);
  const activePriority = PRIORITY_OPTIONS.find(
    (p) => p.value === search.priority,
  );
  const activeMember = members.find((m) => m.userId === search.assigneeId);

  const toggleLabel = useCallback(
    (labelId: string) => {
      const current = search.labelIds ?? [];
      const nextIds = current.includes(labelId)
        ? current.filter((id) => id !== labelId)
        : [...current, labelId];
      const nextSearch: FilterSearch = { ...search };
      if (nextIds.length > 0) {
        nextSearch.labelIds = nextIds;
      } else {
        delete nextSearch.labelIds;
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      void navigate({ search: nextSearch as any });
    },
    [search, navigate],
  );

  // ── Save view invalidation key ─────────────────────────────────────────────
  const [savePopoverKey, setSavePopoverKey] = useState(0);

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-2">
      {/* Filter icon */}
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Filter className="size-3.5" />
        <span className="font-medium">Filters</span>
      </span>

      {/* State filter */}
      <FilterPill
        label={activeState ? activeState.name : "State"}
        active={!!search.stateId}
      >
        <Command>
          <CommandInput placeholder="Search states…" />
          <CommandList>
            <CommandEmpty>No states found.</CommandEmpty>
            <CommandGroup>
              {sortedStates.map((state) => (
                <CommandItem
                  key={state.id}
                  value={state.name}
                  data-checked={search.stateId === state.id}
                  onSelect={() =>
                    setFilter(
                      "stateId",
                      search.stateId === state.id ? undefined : state.id,
                    )
                  }
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: state.color }}
                  />
                  {state.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </FilterPill>

      {/* Priority filter */}
      <FilterPill
        label={activePriority ? activePriority.label : "Priority"}
        active={!!search.priority}
      >
        <Command>
          <CommandList>
            <CommandGroup>
              {PRIORITY_OPTIONS.map((opt) => (
                <CommandItem
                  key={opt.value}
                  value={opt.value}
                  data-checked={search.priority === opt.value}
                  onSelect={() =>
                    setFilter(
                      "priority",
                      search.priority === opt.value ? undefined : opt.value,
                    )
                  }
                >
                  <span className={cn("text-xs font-bold", opt.color)}>●</span>
                  {opt.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </FilterPill>

      {/* Assignee filter */}
      <FilterPill
        label={
          activeMember
            ? `Assignee: ${activeMember.userId.slice(0, 8)}`
            : "Assignee"
        }
        active={!!search.assigneeId}
      >
        <Command>
          <CommandInput placeholder="Search members…" />
          <CommandList>
            <CommandEmpty>No members found.</CommandEmpty>
            <CommandGroup>
              {members.map((member) => (
                <CommandItem
                  key={member.id}
                  value={member.userId}
                  data-checked={search.assigneeId === member.userId}
                  onSelect={() =>
                    setFilter(
                      "assigneeId",
                      search.assigneeId === member.userId
                        ? undefined
                        : member.userId,
                    )
                  }
                >
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {member.userId.slice(0, 8)}
                  </span>
                  <span className="text-xs capitalize">{member.role}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </FilterPill>

      {/* Label filter (multi-select) */}
      <FilterPill
        label="Labels"
        active={(search.labelIds?.length ?? 0) > 0}
        count={search.labelIds?.length}
      >
        <Command>
          <CommandInput placeholder="Search labels…" />
          <CommandList>
            <CommandEmpty>No labels found.</CommandEmpty>
            <CommandGroup>
              {projectLabels.map((label) => {
                const isSelected = search.labelIds?.includes(label.id) ?? false;
                return (
                  <CommandItem
                    key={label.id}
                    value={label.name}
                    data-checked={isSelected}
                    onSelect={() => toggleLabel(label.id)}
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    {label.name}
                    {isSelected && (
                      <Check className="ml-auto size-3 text-primary" />
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </FilterPill>

      {/* Due date filter */}
      <FilterPill
        label="Due Date"
        active={!!search.dueDateFrom || !!search.dueDateTo}
      >
        <div className="flex flex-col gap-2 p-2">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium text-muted-foreground">
              From
            </label>
            <input
              type="date"
              className="rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              value={search.dueDateFrom ?? ""}
              onChange={(e) =>
                setFilter("dueDateFrom", e.target.value || undefined)
              }
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium text-muted-foreground">
              To
            </label>
            <input
              type="date"
              className="rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              value={search.dueDateTo ?? ""}
              onChange={(e) =>
                setFilter("dueDateTo", e.target.value || undefined)
              }
            />
          </div>
          {(search.dueDateFrom || search.dueDateTo) && (
            <button
              type="button"
              className="text-[11px] text-muted-foreground hover:text-destructive"
              onClick={() => {
                const next: FilterSearch = { ...search };
                delete next.dueDateFrom;
                delete next.dueDateTo;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                void navigate({ search: next as any });
              }}
            >
              Clear dates
            </button>
          )}
        </div>
      </FilterPill>

      {/* Clear all button */}
      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearAllFilters}
          className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-xs text-muted-foreground transition-colors hover:border-destructive/50 hover:bg-destructive/5 hover:text-destructive"
          aria-label="Clear all filters"
        >
          <X className="size-3" />
          Clear
        </button>
      )}

      {/* Save view button (only when filters are active) */}
      {hasActiveFilters && (
        <SaveViewPopover
          key={savePopoverKey}
          workspaceSlug={workspaceSlug}
          projectId={projectId}
          filters={search}
          onSaved={() => setSavePopoverKey((k) => k + 1)}
        />
      )}
    </div>
  );
}
