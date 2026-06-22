import { use, useCallback, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useLiveQuery } from "@tanstack/react-db";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { useWorkspace } from "@/contexts/workspace-context";
import { useSession } from "@/lib/auth-client";
import { DatabaseContext } from "@/lib/database-context";
import {
  createProjectCollections,
  type IssueLabelRow,
  type IssueRow,
  type StateRow,
} from "@/lib/db";
import { api } from "@/lib/api-client";
import type { FilterSearch } from "@/components/filters/filter-bar";
import { uiActions } from "@/stores/ui.store";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { IssueCard } from "./issue-card";
import { KanbanColumn } from "./kanban-column";

// ─── Props ────────────────────────────────────────────────────────────────────

interface KanbanBoardProps {
  projectId: string;
  workspaceSlug: string;
  filters?: FilterSearch;
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function KanbanSkeleton() {
  return (
    <div className="flex h-full gap-3 overflow-x-auto p-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="flex w-72 shrink-0 flex-col gap-2">
          <Skeleton className="h-9 w-full rounded-md" />
          {[1, 2, 3].map((j) => (
            <Skeleton key={j} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── KanbanBoard ──────────────────────────────────────────────────────────────

export function KanbanBoard({
  projectId,
  workspaceSlug,
  filters = {},
}: KanbanBoardProps) {
  // ── Contexts ────────────────────────────────────────────────────────────────
  const dbCtx = use(DatabaseContext);
  const { state: workspaceState } = useWorkspace();
  const { data: session } = useSession();

  const workspaceId = workspaceState.activeOrganizationId;
  const userId = session?.user.id;

  // ── Project-scoped collections (states) ─────────────────────────────────────
  // Memoised on projectId — recreated only when the project changes.
  const projectCollections = useMemo(() => {
    if (!workspaceId || !userId) return null;
    return createProjectCollections(projectId, workspaceId, userId);
  }, [projectId, workspaceId, userId]);

  // ── Live data ───────────────────────────────────────────────────────────────
  // Issues: subscribe to whole workspace collection; filter client-side.
  const { data: issuesRaw, isLoading: issuesLoading } = useLiveQuery(
    () => dbCtx?.collections?.issues ?? null,
    [dbCtx?.collections?.issues],
  );

  // States: project-scoped collection.
  const { data: statesRaw, isLoading: statesLoading } = useLiveQuery(
    () => projectCollections?.states ?? null,
    [projectCollections?.states],
  );

  // Issue labels: needed for label filter.
  const { data: issueLabelsRaw } = useLiveQuery(
    () => dbCtx?.collections?.issueLabels ?? null,
    [dbCtx?.collections?.issueLabels],
  );

  // ── Derived data ────────────────────────────────────────────────────────────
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

  // ── Drag state ──────────────────────────────────────────────────────────────
  // activeId: the issue id being dragged (null when idle)
  // optimisticStateMap: overrides Electric-synced state_id during in-flight moves
  // optimisticOrderMap: overrides Electric-synced per-column order during in-flight reorders
  const [activeId, setActiveId] = useState<string | null>(null);
  const [optimisticStateMap, setOptimisticStateMap] = useState<
    Record<string, string>
  >({});
  const [optimisticOrderMap, setOptimisticOrderMap] = useState<
    Record<string, string[]>
  >({});

  const clearOptimistic = useCallback((issueId: string) => {
    setOptimisticStateMap((prev) => {
      const next = { ...prev };
      delete next[issueId];
      return next;
    });
  }, []);

  // ── Helpers ──────────────────────────────────────────────────────────────────
  // Effective state for an issue (optimistic override takes precedence).
  const effectiveStateId = useCallback(
    (issueId: string): string | null =>
      optimisticStateMap[issueId] ??
      projectIssues.find((i) => i.id === issueId)?.state_id ??
      null,
    [optimisticStateMap, projectIssues],
  );

  // Which state does this over-id belong to?
  // If over-id is a state id → that state. If it's an issue id → that issue's state.
  const containerStateId = useCallback(
    (overId: string): string | null => {
      if (sortedStates.some((s) => s.id === overId)) return overId;
      return effectiveStateId(overId);
    },
    [sortedStates, effectiveStateId],
  );

  // ── Grouped issues (for columns) ─────────────────────────────────────────────
  const issuesByState = useMemo<Record<string, IssueRow[]>>(() => {
    const map: Record<string, IssueRow[]> = {};
    sortedStates.forEach((s) => {
      map[s.id] = [];
    });
    projectIssues.forEach((issue) => {
      const sid = optimisticStateMap[issue.id] ?? issue.state_id;
      if (sid && map[sid]) {
        map[sid].push(issue);
      }
    });
    // Sort each column by position (ascending), then apply optimistic reorder if set
    sortedStates.forEach((s) => {
      const optimisticOrder = optimisticOrderMap[s.id];
      if (optimisticOrder) {
        const byId = Object.fromEntries(map[s.id]!.map((i) => [i.id, i]));
        map[s.id] = optimisticOrder
          .map((id) => byId[id])
          .filter((i): i is IssueRow => i !== undefined);
      } else {
        map[s.id]!.sort((a, b) => a.position - b.position);
      }
    });
    return map;
  }, [projectIssues, sortedStates, optimisticStateMap, optimisticOrderMap]);

  const activeIssue = useMemo(
    () => (activeId ? projectIssues.find((i) => i.id === activeId) : null),
    [activeId, projectIssues],
  );

  // ── API mutation ──────────────────────────────────────────────────────────────
  const { mutate: updateIssue } = api.issues.update.useMutation();

  // ── DnD sensors ──────────────────────────────────────────────────────────────
  const sensors = useSensors(
    useSensor(PointerSensor, {
      // 8px movement threshold prevents accidental drags on click
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const handleDragStart = useCallback(({ active }: DragStartEvent) => {
    setActiveId(active.id as string);
  }, []);

  const handleDragOver = useCallback(
    ({ active, over }: DragOverEvent) => {
      if (!over) return;

      const activeIssueId = active.id as string;
      const overId = over.id as string;

      const fromStateId = effectiveStateId(activeIssueId);
      const toStateId = containerStateId(overId);

      // Only update if moving to a different column
      if (toStateId && toStateId !== fromStateId) {
        setOptimisticStateMap((prev) => ({
          ...prev,
          [activeIssueId]: toStateId,
        }));
      }
    },
    [effectiveStateId, containerStateId],
  );

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      setActiveId(null);

      if (!over) {
        clearOptimistic(active.id as string);
        return;
      }

      const activeIssueId = active.id as string;
      const overId = over.id as string;
      const originalStateId = projectIssues.find(
        (i) => i.id === activeIssueId,
      )?.state_id;
      const newStateId = optimisticStateMap[activeIssueId];

      // ── Cross-column move ──────────────────────────────────────────────────
      if (newStateId && newStateId !== originalStateId) {
        updateIssue(
          {
            params: { workspaceSlug, projectId, issueId: activeIssueId },
            body: { stateId: newStateId },
          },
          {
            onSuccess: () => {
              clearOptimistic(activeIssueId);
              toast.success("Status updated.");
            },
            onError: () => {
              clearOptimistic(activeIssueId);
              toast.error("Failed to update issue status. Please try again.");
            },
          },
        );
        return;
      }

      // ── Within-column reorder ──────────────────────────────────────────────
      const stateId = originalStateId ?? effectiveStateId(activeIssueId);
      if (!stateId) {
        clearOptimistic(activeIssueId);
        return;
      }

      const columnIssues = issuesByState[stateId] ?? [];
      const activeIndex = columnIssues.findIndex((i) => i.id === activeIssueId);
      const overIndex = columnIssues.findIndex((i) => i.id === overId);

      // overId may be the column container itself — nothing to reorder
      if (activeIndex === -1 || overIndex === -1 || activeIndex === overIndex) {
        clearOptimistic(activeIssueId);
        return;
      }

      const reordered = arrayMove(columnIssues, activeIndex, overIndex);

      // Apply optimistic order immediately
      setOptimisticOrderMap((prev) => ({
        ...prev,
        [stateId]: reordered.map((i) => i.id),
      }));

      // Persist new position for the moved issue (index * 1000 leaves gaps for
      // future inserts without requiring a full-column rewrite)
      const newPosition = overIndex * 1000;
      updateIssue(
        {
          params: { workspaceSlug, projectId, issueId: activeIssueId },
          body: { position: newPosition },
        },
        {
          onSuccess: () => {
            // Electric streams the authoritative position; clear optimistic order
            setOptimisticOrderMap((prev) => {
              const next = { ...prev };
              delete next[stateId];
              return next;
            });
          },
          onError: () => {
            // Roll back optimistic order on failure
            setOptimisticOrderMap((prev) => {
              const next = { ...prev };
              delete next[stateId];
              return next;
            });
            toast.error("Failed to reorder issue. Please try again.");
          },
        },
      );

      clearOptimistic(activeIssueId);
    },
    [
      projectIssues,
      optimisticStateMap,
      issuesByState,
      updateIssue,
      workspaceSlug,
      projectId,
      clearOptimistic,
      effectiveStateId,
    ],
  );

  const handleDragCancel = useCallback(() => {
    if (activeId) {
      clearOptimistic(activeId);
      setOptimisticOrderMap((prev) => {
        const stateId = effectiveStateId(activeId);
        if (!stateId) return prev;
        const next = { ...prev };
        delete next[stateId];
        return next;
      });
    }
    setActiveId(null);
  }, [activeId, clearOptimistic, effectiveStateId]);

  // ── Render ────────────────────────────────────────────────────────────────────

  if (issuesLoading || statesLoading) {
    return <KanbanSkeleton />;
  }

  if (sortedStates.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-sm text-muted-foreground">
          No states configured. Add states in project settings.
        </p>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {/* Board toolbar */}
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2">
        <span className="text-sm font-medium text-foreground/70">Board</span>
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

      {/* Horizontal scrollable board */}
      <div
        className="flex flex-1 gap-3 overflow-x-auto p-4 pb-6"
        role="region"
        aria-label="Kanban board"
      >
        {sortedStates.map((state) => (
          <KanbanColumn
            key={state.id}
            state={state}
            issues={issuesByState[state.id] ?? []}
            workspaceSlug={workspaceSlug}
          />
        ))}
      </div>

      {/* Drag overlay — floating ghost card while dragging (no link in overlay) */}
      <DragOverlay>
        {activeIssue ? <IssueCard issue={activeIssue} isOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
