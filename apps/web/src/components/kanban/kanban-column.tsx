import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { cn } from "@/lib/utils";
import type { StateRow, IssueRow } from "@/lib/db";
import { SortableIssueCard } from "./issue-card";

interface KanbanColumnProps {
  state: StateRow;
  issues: IssueRow[];
  workspaceSlug?: string;
}

export function KanbanColumn({
  state,
  issues,
  workspaceSlug,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: state.id });

  return (
    <div
      className="flex w-72 shrink-0 flex-col"
      role="group"
      aria-label={state.name}
    >
      {/* Column header */}
      <div className="flex items-center gap-2 rounded-t-md px-3 py-2.5">
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: state.color }}
          aria-hidden="true"
        />
        <span className="text-sm font-medium text-foreground">
          {state.name}
        </span>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {issues.length}
        </span>
      </div>

      {/* Droppable column body */}
      <div
        ref={setNodeRef}
        className={cn(
          "flex flex-1 flex-col gap-2 rounded-md p-2",
          "min-h-20 transition-colors duration-150",
          isOver ? "bg-accent/30" : "bg-muted/20",
        )}
      >
        <SortableContext
          items={issues.map((i) => i.id)}
          strategy={verticalListSortingStrategy}
        >
          {issues.map((issue) => (
            <SortableIssueCard
              key={issue.id}
              issue={issue}
              workspaceSlug={workspaceSlug}
            />
          ))}
        </SortableContext>

        {/* Empty state */}
        {issues.length === 0 && (
          <div
            className={cn(
              "flex flex-1 items-center justify-center rounded-sm py-6",
              "border border-dashed border-border/40 text-xs text-muted-foreground",
              isOver && "border-primary/40 text-primary",
            )}
          >
            {isOver ? "Drop here" : "No issues"}
          </div>
        )}
      </div>
    </div>
  );
}
