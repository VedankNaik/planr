// ─── IssueList ─────────────────────────────────────────────────────────────────
//
// Table view of project issues using TanStack Table + TanStack Virtual.
// Features:
//   - Virtualised rows (only visible rows in DOM) — handles 10k+ issues
//   - Sortable columns
//   - Inline state + priority editing
//   - Row selection (checkboxes) wired to selectionStore
//   - Group by: state | priority | assignee | none
//   - Skeleton loading state

import { use, useCallback, useMemo, useRef, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getGroupedRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type { GroupingState, Row, SortingState } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useLiveQuery } from "@tanstack/react-db";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  ChevronsUpDownIcon,
  Plus,
} from "lucide-react";
import { toast } from "sonner";

import { useWorkspace } from "@/contexts/workspace-context";
import { useSession } from "@/lib/auth-client";
import { DatabaseContext } from "@/lib/database-context";
import {
  createProjectCollections,
  type IssueLabelRow,
  type IssueRow,
  type LabelRow,
  type StateRow,
} from "@/lib/db";
import { api } from "@/lib/api-client";
import { uiActions } from "@/stores/ui.store";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { selectionActions, useSelectionStore } from "@/stores/selection.store";
import type { FilterSearch } from "@/components/filters/filter-bar";
import { cn } from "@/lib/utils";
import { issueListColumns, PRIORITY_CONFIG } from "./issue-list-columns";
import type { IssueTableMeta } from "./issue-list-columns";
import { useWorkspaceMembers } from "@/hooks/use-workspace-members";

// ─── Props ─────────────────────────────────────────────────────────────────────

interface IssueListProps {
  projectId: string;
  workspaceSlug: string;
  filters?: FilterSearch;
}

// ─── Group by options ──────────────────────────────────────────────────────────

type GroupByOption = "none" | "state_id" | "priority" | "assignee_id";

const GROUP_BY_OPTIONS: { value: GroupByOption; label: string }[] = [
  { value: "none", label: "None" },
  { value: "state_id", label: "State" },
  { value: "priority", label: "Priority" },
  { value: "assignee_id", label: "Assignee" },
];

// ─── Skeleton ──────────────────────────────────────────────────────────────────

function IssueListSkeleton() {
  return (
    <div className="flex flex-col gap-1 p-4">
      <div className="flex gap-2 mb-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-7 w-20 rounded-md" />
        ))}
      </div>
      <Skeleton className="h-9 w-full rounded-md" />
      {Array.from({ length: 8 }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full rounded-md" />
      ))}
    </div>
  );
}

// ─── Group header row ──────────────────────────────────────────────────────────

interface GroupHeaderRowProps {
  row: Row<IssueRow>;
  states: StateRow[];
}

function GroupHeaderRow({ row, states }: GroupHeaderRowProps) {
  const memberMap = row.table.options.meta?.issueListMeta.memberMap;
  const groupingValue = row.groupingValue as string | null;
  const groupingColumnId = row.groupingColumnId;

  let label = groupingValue ?? "None";

  if (groupingColumnId === "state_id") {
    const state = states.find((s) => s.id === groupingValue);
    label = state?.name ?? "No state";
  } else if (groupingColumnId === "priority") {
    label =
      PRIORITY_CONFIG[groupingValue as IssueRow["priority"]]?.label ??
      "No priority";
  } else if (groupingColumnId === "assignee_id") {
    if (groupingValue) {
      const member = memberMap.get(groupingValue);
      const displayName =
        member?.name ?? member?.email ?? groupingValue.slice(0, 8);
      label = displayName;
    } else {
      label = "Unassigned";
    }
  }

  return (
    <div
      className="flex items-center gap-2 px-2 py-1.5 bg-muted/50 border-b border-border/50 cursor-pointer select-none transition-colors hover:bg-muted/70"
      onClick={row.getToggleExpandedHandler()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ")
          row.getToggleExpandedHandler()();
      }}
    >
      {row.getIsExpanded() ? (
        <ChevronDownIcon className="size-3.5 text-muted-foreground shrink-0" />
      ) : (
        <ChevronRightIcon className="size-3.5 text-muted-foreground shrink-0" />
      )}
      <span className="text-xs font-medium text-foreground">{label}</span>
      <span className="text-xs text-muted-foreground ml-1">
        ({row.subRows.length})
      </span>
    </div>
  );
}

// ─── IssueList ─────────────────────────────────────────────────────────────────

export function IssueList({
  projectId,
  workspaceSlug,
  filters = {},
}: IssueListProps) {
  // ── Contexts ─────────────────────────────────────────────────────────────────
  const dbCtx = use(DatabaseContext);
  const { state: workspaceState } = useWorkspace();
  const { data: session } = useSession();

  const workspaceId = workspaceState.activeOrganizationId;
  const userId = session?.user.id;

  // ── Workspace member map (userId → name/email) ────────────────────────────
  const memberMap = useWorkspaceMembers();

  // ── Project-scoped collections ────────────────────────────────────────────
  // Issues, issueLabels, and labels come from the workspace-scoped collections
  // (same pattern as KanbanBoard). projectCollections is used only for states
  // since states are project-scoped shapes in Electric.
  const projectCollections = useMemo(() => {
    if (!workspaceId || !userId) return null;
    return createProjectCollections(projectId, workspaceId, userId);
  }, [projectId, workspaceId, userId]);

  // ── Live data ─────────────────────────────────────────────────────────────
  const { data: issuesRaw, isLoading: issuesLoading } = useLiveQuery(
    () => dbCtx?.collections?.issues ?? null,
    [dbCtx?.collections?.issues],
  );

  const { data: statesRaw, isLoading: statesLoading } = useLiveQuery(
    () => projectCollections?.states ?? null,
    [projectCollections?.states],
  );

  const { data: issueLabelsRaw } = useLiveQuery(
    () => dbCtx?.collections?.issueLabels ?? null,
    [dbCtx?.collections?.issueLabels],
  );

  const { data: labelsRaw } = useLiveQuery(
    () => dbCtx?.collections?.labels ?? null,
    [dbCtx?.collections?.labels],
  );

  // ── Derived data ──────────────────────────────────────────────────────────
  const projectIssues = useMemo<IssueRow[]>(() => {
    let issues = ((issuesRaw ?? []) as IssueRow[]).filter(
      (issue) => issue.project_id === projectId,
    );

    if (filters.stateId) {
      issues = issues.filter((i) => i.state_id === filters.stateId);
    }
    if (filters.priority) {
      issues = issues.filter((i) => i.priority === filters.priority);
    }
    if (filters.assigneeId) {
      issues = issues.filter((i) => i.assignee_id === filters.assigneeId);
    }
    if (filters.labelIds && filters.labelIds.length > 0) {
      const junctions = (issueLabelsRaw ?? []) as IssueLabelRow[];
      const issueIdSet = new Set(
        junctions
          .filter((il) => filters.labelIds!.includes(il.label_id))
          .map((il) => il.issue_id),
      );
      issues = issues.filter((i) => issueIdSet.has(i.id));
    }
    if (filters.dueDateFrom) {
      issues = issues.filter(
        (i) => i.due_date != null && i.due_date >= filters.dueDateFrom!,
      );
    }
    if (filters.dueDateTo) {
      issues = issues.filter(
        (i) => i.due_date != null && i.due_date <= filters.dueDateTo!,
      );
    }

    return issues;
  }, [issuesRaw, projectId, filters, issueLabelsRaw]);

  const sortedStates = useMemo<StateRow[]>(
    () =>
      [...((statesRaw ?? []) as StateRow[])].sort(
        (a, b) => a.position - b.position,
      ),
    [statesRaw],
  );

  // Build issueId → LabelRow[] map from junction + labels collections
  const getIssueLabels = useMemo<(issueId: string) => LabelRow[]>(() => {
    const junctions = (issueLabelsRaw ?? []) as IssueLabelRow[];
    const allLabels = (labelsRaw ?? []) as LabelRow[];
    const labelById = new Map<string, LabelRow>(
      allLabels.map((l) => [l.id, l]),
    );
    const map = new Map<string, LabelRow[]>();
    for (const junction of junctions) {
      const label = labelById.get(junction.label_id);
      if (!label) continue;
      const existing = map.get(junction.issue_id);
      if (existing) {
        existing.push(label);
      } else {
        map.set(junction.issue_id, [label]);
      }
    }
    return (issueId: string) => map.get(issueId) ?? [];
  }, [issueLabelsRaw, labelsRaw]);

  // ── Selection store ───────────────────────────────────────────────────────
  const selectedIds = useSelectionStore((s) => s.selectedIssueIds);

  // ── Table state ───────────────────────────────────────────────────────────
  const [sorting, setSorting] = useState<SortingState>([]);
  const [groupBy, setGroupBy] = useState<GroupByOption>("none");
  const [grouping, setGrouping] = useState<GroupingState>([]);
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    columnId: string;
  } | null>(null);

  // Keep grouping state in sync with groupBy toggle
  const handleGroupByChange = useCallback((value: GroupByOption) => {
    setGroupBy(value);
    setGrouping(value === "none" ? [] : [value]);
  }, []);

  // ── API mutations ─────────────────────────────────────────────────────────
  const { mutate: updateIssue } = api.issues.update.useMutation();

  const handleUpdateState = useCallback(
    (issueId: string, stateId: string) => {
      updateIssue(
        { params: { workspaceSlug, projectId, issueId }, body: { stateId } },
        {
          onSuccess: () => toast.success("Status updated."),
          onError: () => toast.error("Failed to update issue state."),
        },
      );
    },
    [updateIssue, workspaceSlug, projectId],
  );

  const handleUpdatePriority = useCallback(
    (issueId: string, priority: IssueRow["priority"]) => {
      updateIssue(
        { params: { workspaceSlug, projectId, issueId }, body: { priority } },
        {
          onSuccess: () => toast.success("Priority updated."),
          onError: () => toast.error("Failed to update issue priority."),
        },
      );
    },
    [updateIssue, workspaceSlug, projectId],
  );

  // ── Selection handlers ────────────────────────────────────────────────────
  const handleToggleSelect = useCallback((id: string) => {
    selectionActions.toggleIssue(id);
  }, []);

  const handleToggleSelectAll = useCallback((ids: string[]) => {
    if (ids.length === 0) {
      selectionActions.clearSelection();
    } else {
      selectionActions.selectAll(ids);
    }
  }, []);

  const allIds = useMemo(() => projectIssues.map((i) => i.id), [projectIssues]);

  // ── Table meta ────────────────────────────────────────────────────────────
  const tableMeta: IssueTableMeta = useMemo(
    () => ({
      workspaceSlug,
      states: sortedStates,
      editingCell,
      setEditingCell,
      onUpdateState: handleUpdateState,
      onUpdatePriority: handleUpdatePriority,
      selectedIds,
      onToggleSelect: handleToggleSelect,
      onToggleSelectAll: handleToggleSelectAll,
      allIds,
      getIssueLabels,
      memberMap,
    }),
    [
      workspaceSlug,
      sortedStates,
      editingCell,
      handleUpdateState,
      handleUpdatePriority,
      selectedIds,
      handleToggleSelect,
      handleToggleSelectAll,
      allIds,
      getIssueLabels,
      memberMap,
    ],
  );

  // ── Memoised columns ──────────────────────────────────────────────────────
  // Column definitions are stable (defined outside component) — empty deps intentional.
  const columns = useMemo(() => issueListColumns, []);

  // ── Table instance ────────────────────────────────────────────────────────
  const table = useReactTable({
    data: projectIssues,
    columns,
    state: {
      sorting,
      grouping,
    },
    onSortingChange: setSorting,
    onGroupingChange: setGrouping,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getRowId: (row) => row.id,
    autoResetExpanded: false,
    meta: {
      issueListMeta: tableMeta,
    },
  });

  // ── Virtualization ────────────────────────────────────────────────────────
  const scrollRef = useRef<HTMLDivElement>(null);
  const { rows } = table.getRowModel();

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 40,
    overscan: 10,
  });

  // ── Loading ───────────────────────────────────────────────────────────────
  if (issuesLoading || statesLoading) {
    return <IssueListSkeleton />;
  }

  // ── Empty state ───────────────────────────────────────────────────────────
  if (projectIssues.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted-foreground">No issues found.</p>
      </div>
    );
  }

  // ── Column widths for the sticky header ───────────────────────────────────
  const headerGroups = table.getHeaderGroups();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* ── Toolbar ─────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-border px-4 py-2">
        <span className="text-xs text-muted-foreground font-medium mr-1">
          Group by:
        </span>
        {GROUP_BY_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            variant={groupBy === opt.value ? "default" : "ghost"}
            size="sm"
            onClick={() => handleGroupByChange(opt.value)}
            className="h-6 px-2.5 text-xs"
          >
            {opt.label}
          </Button>
        ))}
        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            {projectIssues.length} issue{projectIssues.length !== 1 ? "s" : ""}
            {selectedIds.size > 0 && (
              <span className="ml-2 text-primary font-medium">
                · {selectedIds.size} selected
              </span>
            )}
          </span>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => uiActions.openModal("create-issue")}
                  aria-label="Create issue"
                />
              }
            >
              <Plus className="size-4" />
              <span>Create Issue</span>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={4}>
              <span>Create Issue</span>
              <kbd
                data-slot="kbd"
                className="ml-1.5 inline-flex h-4 items-center rounded border border-background/20 bg-background/10 px-1 font-mono text-[10px] text-background/70"
              >
                C
              </kbd>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* ── Table ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col overflow-hidden flex-1">
        {/* Sticky header */}
        <div className="border-b border-border bg-muted/30 shrink-0">
          {headerGroups.map((headerGroup) => (
            <div key={headerGroup.id} className="flex">
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sortDir = header.column.getIsSorted();
                return (
                  <div
                    key={header.id}
                    style={{ width: header.column.getSize() }}
                    className={cn(
                      "flex items-center gap-1 px-2 py-2 text-xs font-medium text-muted-foreground shrink-0",
                      canSort &&
                        "cursor-pointer select-none hover:text-foreground",
                    )}
                    onClick={
                      canSort
                        ? header.column.getToggleSortingHandler()
                        : undefined
                    }
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                    {canSort && (
                      <span className="ml-auto shrink-0">
                        {sortDir === "asc" ? (
                          <ArrowUpIcon className="size-3" />
                        ) : sortDir === "desc" ? (
                          <ArrowDownIcon className="size-3" />
                        ) : (
                          <ChevronsUpDownIcon className="size-3 opacity-40" />
                        )}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Virtualised body */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-auto"
          role="grid"
          aria-label="Issues list"
        >
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const row = rows[virtualRow.index];
              if (!row) return null;

              const isGroupRow = row.getIsGrouped();

              return (
                <div
                  key={row.id}
                  data-index={virtualRow.index}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  {isGroupRow ? (
                    <GroupHeaderRow row={row} states={sortedStates} />
                  ) : (
                    <div
                      className={cn(
                        "flex items-center border-b border-border/40 transition-colors hover:bg-muted/20",
                        selectedIds.has(row.original.id) && "bg-primary/5",
                      )}
                      style={{ height: virtualRow.size }}
                    >
                      {row.getVisibleCells().map((cell) => {
                        // Skip aggregated cells in non-group rows
                        if (cell.getIsAggregated()) return null;
                        if (cell.getIsPlaceholder()) return null;
                        return (
                          <div
                            key={cell.id}
                            style={{ width: cell.column.getSize() }}
                            className="flex items-center px-2 shrink-0 overflow-hidden"
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
