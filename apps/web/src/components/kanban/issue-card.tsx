import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/routes";
import type { IssueRow } from "@/lib/db";

// ─── Priority display config ──────────────────────────────────────────────────

const PRIORITY_DOT: Record<IssueRow["priority"], string> = {
  urgent: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-yellow-400",
  low: "bg-blue-400",
  none: "bg-muted-foreground/40",
};

// ─── IssueCard ────────────────────────────────────────────────────────────────
// Presentational card — renders the issue data.
// When not in drag overlay mode, the title is a link to the issue detail page.

interface IssueCardProps {
  issue: IssueRow;
  workspaceSlug?: string;
  /** When true, rendered as a floating overlay during drag — no drag ghost style */
  isOverlay?: boolean;
  /** When true, the original card slot is a semi-transparent ghost */
  isGhost?: boolean;
}

export function IssueCard({
  issue,
  workspaceSlug,
  isOverlay = false,
  isGhost = false,
}: IssueCardProps) {
  const hasMeta = !!issue.assignee_id || !!issue.due_date;

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-md border border-border bg-card p-3",
        "select-none transition-shadow duration-150",
        isGhost && "opacity-40",
        isOverlay && "shadow-xl rotate-1 cursor-grabbing",
        !isOverlay && !isGhost && "hover:shadow-sm hover:border-border/70",
      )}
    >
      {/* Priority dot + sequence ID */}
      <div className="flex items-center gap-1.5">
        <span
          className={cn(
            "size-2 shrink-0 rounded-full",
            PRIORITY_DOT[issue.priority],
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
}

export function SortableIssueCard({
  issue,
  workspaceSlug,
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
      />
    </div>
  );
}
