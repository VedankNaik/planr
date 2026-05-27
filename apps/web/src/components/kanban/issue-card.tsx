import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/routes";
import { PRIORITY_CONFIG } from "@/components/issue-list/issue-list-columns";
import { selectionActions, useIsIssueSelected } from "@/stores/selection.store";
import { Checkbox } from "@/components/ui/checkbox";
import type { IssueRow } from "@/lib/db";

// ─── IssueCard ────────────────────────────────────────────────────────────────
// Presentational card — renders the issue data.
// When not in drag overlay mode, the title is a link to the issue detail page.
// A checkbox overlay appears on hover or when the issue is selected, allowing
// single-click selection from the kanban board.

interface IssueCardProps {
  issue: IssueRow;
  workspaceSlug?: string;
  /** When true, rendered as a floating overlay during drag — no drag ghost style */
  isOverlay?: boolean;
  /** When true, the original card slot is a semi-transparent ghost */
  isGhost?: boolean;
  /** Called when the user shift-clicks the card (for range selection) */
  onShiftClick?: (issueId: string) => void;
}

export function IssueCard({
  issue,
  workspaceSlug,
  isOverlay = false,
  isGhost = false,
  onShiftClick,
}: IssueCardProps) {
  const hasMeta = !!issue.assignee_id || !!issue.due_date;
  const isSelected = useIsIssueSelected(issue.id);

  function handleCardClick(e: React.MouseEvent) {
    if (isOverlay) return;
    // Shift+click → range selection (delegate to parent)
    if (e.shiftKey && onShiftClick) {
      e.preventDefault();
      onShiftClick(issue.id);
      return;
    }
    // Plain click on the card background (not link) → toggle selection
    if ((e.target as HTMLElement).closest("a") === null) {
      selectionActions.toggleIssue(issue.id);
    }
  }

  function handleCheckboxChange() {
    selectionActions.toggleIssue(issue.id);
  }

  return (
    <div
      className={cn(
        "group/card relative flex flex-col gap-1.5 rounded-md border border-border bg-card p-3",
        "select-none transition-shadow duration-150",
        isGhost && "opacity-40",
        isOverlay && "shadow-xl rotate-1 cursor-grabbing",
        !isOverlay &&
          !isGhost &&
          "hover:shadow-sm hover:border-border/70 cursor-pointer",
        isSelected && !isOverlay && "ring-2 ring-primary/50 border-primary/40",
      )}
      onClick={handleCardClick}
    >
      {/* Checkbox — visible on hover or when selected */}
      {!isOverlay && (
        <div
          className={cn(
            "absolute top-2 right-2 transition-opacity",
            isSelected
              ? "opacity-100"
              : "opacity-0 group-hover/card:opacity-100",
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox
            checked={isSelected}
            onCheckedChange={handleCheckboxChange}
            aria-label={`Select issue ${issue.sequence_id}`}
          />
        </div>
      )}

      {/* Priority dot + sequence ID */}
      <div className="flex items-center gap-1.5 pr-6">
        <span
          className={cn(
            "size-2 shrink-0 rounded-full",
            PRIORITY_CONFIG[issue.priority].dotClass,
          )}
          aria-label={`Priority: ${issue.priority}`}
        />
        <span className="font-mono text-xs text-muted-foreground">
          {issue.sequence_id}
        </span>
      </div>

      {/* Title — links to detail when not in overlay */}
      {workspaceSlug && !isOverlay ? (
        <Link
          to={ROUTES.issueDetail}
          params={{
            workspaceSlug,
            projectId: issue.project_id,
            issueId: issue.id,
          }}
          className="line-clamp-2 text-sm leading-snug text-card-foreground hover:text-primary transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          {issue.title}
        </Link>
      ) : (
        <p className="line-clamp-2 text-sm leading-snug text-card-foreground">
          {issue.title}
        </p>
      )}

      {/* Footer row */}
      {hasMeta && (
        <div className="mt-0.5 flex items-center gap-2">
          {issue.due_date && (
            <span className="text-xs text-muted-foreground">
              {new Date(issue.due_date).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </span>
          )}
          {issue.assignee_id && (
            <div
              className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground"
              title={`Assigned to ${issue.assignee_id}`}
              aria-label="Assignee"
            >
              {issue.assignee_id.slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── SortableIssueCard ────────────────────────────────────────────────────────
// Wraps IssueCard with dnd-kit sortable behaviour.
// Use inside a SortableContext.

interface SortableIssueCardProps {
  issue: IssueRow;
  workspaceSlug?: string;
  /** Called when the user shift-clicks the card (for range selection) */
  onShiftClick?: (issueId: string) => void;
}

export function SortableIssueCard({
  issue,
  workspaceSlug,
  onShiftClick,
}: SortableIssueCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: issue.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 rounded-md"
      aria-roledescription="sortable"
    >
      <IssueCard
        issue={issue}
        workspaceSlug={workspaceSlug}
        isGhost={isDragging}
        onShiftClick={onShiftClick}
      />
    </div>
  );
}
