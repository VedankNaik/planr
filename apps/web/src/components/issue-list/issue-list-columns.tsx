// ─── Issue List Column Definitions ────────────────────────────────────────────
//
// Typed column definitions for the TanStack Table issue list view.
// Columns: select (checkbox), sequence_id, title, state, priority,
//          assignee, due_date, created_at.
//
// Inline editing is handled via table meta:
//   - state_id: clicking state cell opens a state select dropdown
//   - priority: clicking priority cell opens a priority select dropdown
//
// All editing callbacks are injected through the `meta` field so column
// definitions remain pure and do not depend on React hooks directly.

import { createColumnHelper } from "@tanstack/react-table";
import { Link } from "@tanstack/react-router";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/routes";
import type { IssueRow, LabelRow, StateRow } from "@/lib/db";
import type { WorkspaceMemberMap } from "@/hooks/use-workspace-members";

// ─── Priority display config ──────────────────────────────────────────────────

export const PRIORITY_CONFIG: Record<
  IssueRow["priority"],
  { label: string; dotClass: string }
> = {
  urgent: { label: "Urgent", dotClass: "bg-red-500" },
  high: { label: "High", dotClass: "bg-orange-500" },
  medium: { label: "Medium", dotClass: "bg-yellow-400" },
  low: { label: "Low", dotClass: "bg-blue-400" },
  none: { label: "No priority", dotClass: "bg-muted-foreground/40" },
};

export const PRIORITY_ORDER: IssueRow["priority"][] = [
  "urgent",
  "high",
  "medium",
  "low",
  "none",
];

// ─── State type display config ────────────────────────────────────────────────

export const STATE_TYPE_CONFIG: Record<StateRow["type"], { dotClass: string }> =
  {
    backlog: { dotClass: "bg-slate-400" },
    unstarted: { dotClass: "bg-gray-400" },
    started: { dotClass: "bg-blue-500" },
    completed: { dotClass: "bg-green-500" },
    cancelled: { dotClass: "bg-red-400" },
  };

// ─── Row type for the table (issue + derived display data) ────────────────────

export interface IssueTableMeta {
  workspaceSlug: string;
  states: StateRow[];
  editingCell: { rowId: string; columnId: string } | null;
  setEditingCell: (cell: { rowId: string; columnId: string } | null) => void;
  onUpdateState: (issueId: string, stateId: string) => void;
  onUpdatePriority: (issueId: string, priority: IssueRow["priority"]) => void;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (ids: string[]) => void;
  allIds: string[];
  getIssueLabels: (issueId: string) => LabelRow[];
  /** userId → { name, email, image } — used to resolve assignee display names */
  memberMap: WorkspaceMemberMap;
}

// Extend TanStack Table meta type
declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface TableMeta<TData> {
    issueListMeta: IssueTableMeta;
  }
}

// ─── Column helper ────────────────────────────────────────────────────────────

const columnHelper = createColumnHelper<IssueRow>();

// ─── Inline state cell ────────────────────────────────────────────────────────

function StateCellDisplay({
  issue,
  meta,
}: {
  issue: IssueRow;
  meta: IssueTableMeta;
}) {
  const state = meta.states.find((s) => s.id === issue.state_id);
  const isEditing =
    meta.editingCell?.rowId === issue.id &&
    meta.editingCell.columnId === "state_id";

  if (isEditing) {
    return (
      <div
        className="relative w-full"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            meta.setEditingCell(null);
        }}
      >
        <select
          autoFocus
          className="w-full rounded border border-input bg-background px-2 py-0.5 text-xs outline-none focus:ring-1 focus:ring-ring"
          value={issue.state_id ?? ""}
          onChange={(e) => {
            meta.onUpdateState(issue.id, e.target.value);
            meta.setEditingCell(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") meta.setEditingCell(null);
          }}
        >
          {meta.states.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-xs hover:bg-accent/50 transition-colors text-left"
      onClick={() =>
        meta.setEditingCell({ rowId: issue.id, columnId: "state_id" })
      }
      title="Click to edit state"
    >
      {state ? (
        <>
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              STATE_TYPE_CONFIG[state.type].dotClass,
            )}
          />
          <span className="truncate">{state.name}</span>
        </>
      ) : (
        <span className="text-muted-foreground">No state</span>
      )}
    </button>
  );
}

// ─── Inline priority cell ─────────────────────────────────────────────────────

function PriorityCellDisplay({
  issue,
  meta,
}: {
  issue: IssueRow;
  meta: IssueTableMeta;
}) {
  const config = PRIORITY_CONFIG[issue.priority];
  const isEditing =
    meta.editingCell?.rowId === issue.id &&
    meta.editingCell.columnId === "priority";

  if (isEditing) {
    return (
      <div
        className="relative w-full"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            meta.setEditingCell(null);
        }}
      >
        <select
          autoFocus
          className="w-full rounded border border-input bg-background px-2 py-0.5 text-xs outline-none focus:ring-1 focus:ring-ring"
          value={issue.priority}
          onChange={(e) => {
            meta.onUpdatePriority(
              issue.id,
              e.target.value as IssueRow["priority"],
            );
            meta.setEditingCell(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") meta.setEditingCell(null);
          }}
        >
          {PRIORITY_ORDER.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_CONFIG[p].label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-xs hover:bg-accent/50 transition-colors text-left"
      onClick={() =>
        meta.setEditingCell({ rowId: issue.id, columnId: "priority" })
      }
      title="Click to edit priority"
    >
      <span className={cn("size-2 shrink-0 rounded-full", config.dotClass)} />
      <span className="truncate">{config.label}</span>
    </button>
  );
}

// ─── Column definitions ───────────────────────────────────────────────────────

export const issueListColumns = [
  // ── Select (checkbox) ──────────────────────────────────────────────────────
  columnHelper.display({
    id: "select",
    size: 40,
    enableSorting: false,
    header: ({ table }) => {
      const meta = table.options.meta?.issueListMeta;
      if (!meta) return null;
      const allSelected =
        meta.allIds.length > 0 &&
        meta.allIds.every((id) => meta.selectedIds.has(id));
      const someSelected =
        !allSelected && meta.allIds.some((id) => meta.selectedIds.has(id));
      return (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={allSelected ? true : someSelected ? undefined : false}
            onCheckedChange={() => {
              if (allSelected) {
                meta.onToggleSelectAll([]);
              } else {
                meta.onToggleSelectAll(meta.allIds);
              }
            }}
            aria-label="Select all issues"
          />
        </div>
      );
    },
    cell: ({ row, table }) => {
      const meta = table.options.meta?.issueListMeta;
      if (!meta) return null;
      const issue = row.original;
      return (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={meta.selectedIds.has(issue.id)}
            onCheckedChange={() => meta.onToggleSelect(issue.id)}
            aria-label={`Select issue ${issue.sequence_id}`}
          />
        </div>
      );
    },
  }),

  // ── Sequence ID ────────────────────────────────────────────────────────────
  columnHelper.accessor("sequence_id", {
    id: "sequence_id",
    header: "ID",
    size: 90,
    cell: (info) => (
      <span className="font-mono text-xs text-muted-foreground">
        {info.getValue()}
      </span>
    ),
    sortingFn: "alphanumeric",
  }),

  // ── Title ──────────────────────────────────────────────────────────────────
  columnHelper.accessor("title", {
    id: "title",
    header: "Title",
    size: 380,
    cell: (info) => {
      const issue = info.row.original;
      const meta = info.table.options.meta?.issueListMeta;
      if (!meta)
        return <span className="truncate text-sm">{info.getValue()}</span>;
      return (
        <Link
          to={ROUTES.issueDetail}
          params={{
            workspaceSlug: meta.workspaceSlug,
            projectId: issue.project_id,
            issueId: issue.id,
          }}
          className="block truncate text-sm text-foreground hover:text-primary transition-colors"
        >
          {info.getValue()}
        </Link>
      );
    },
    sortingFn: "text",
  }),

  // ── State ──────────────────────────────────────────────────────────────────
  columnHelper.accessor("state_id", {
    id: "state_id",
    header: "State",
    size: 130,
    cell: (info) => {
      const meta = info.table.options.meta?.issueListMeta;
      if (!meta) return null;
      return <StateCellDisplay issue={info.row.original} meta={meta} />;
    },
    sortingFn: (rowA, rowB) => {
      const stateIdA = rowA.original.state_id ?? "";
      const stateIdB = rowB.original.state_id ?? "";
      return stateIdA.localeCompare(stateIdB);
    },
    enableGrouping: true,
  }),

  // ── Priority ───────────────────────────────────────────────────────────────
  columnHelper.accessor("priority", {
    id: "priority",
    header: "Priority",
    size: 120,
    cell: (info) => {
      const meta = info.table.options.meta?.issueListMeta;
      if (!meta) return null;
      return <PriorityCellDisplay issue={info.row.original} meta={meta} />;
    },
    sortingFn: (rowA, rowB) => {
      const order = PRIORITY_ORDER;
      return (
        order.indexOf(rowA.original.priority) -
        order.indexOf(rowB.original.priority)
      );
    },
    enableGrouping: true,
  }),

  // ── Assignee ───────────────────────────────────────────────────────────────
  columnHelper.accessor("assignee_id", {
    id: "assignee_id",
    header: "Assignee",
    size: 110,
    cell: (info) => {
      const assigneeId = info.getValue();
      if (!assigneeId)
        return <span className="text-xs text-muted-foreground">—</span>;
      const meta = info.table.options.meta?.issueListMeta;
      const member = meta?.memberMap.get(assigneeId);
      const displayName =
        member?.name ?? member?.email ?? assigneeId.slice(0, 8);
      const avatarLetter = (member?.name ?? member?.email ?? assigneeId)
        .slice(0, 1)
        .toUpperCase();
      return (
        <div className="flex items-center gap-1.5">
          <div
            className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground"
            title={displayName}
          >
            {avatarLetter}
          </div>
          <span className="truncate text-xs text-muted-foreground">
            {displayName}
          </span>
        </div>
      );
    },
    sortingFn: "alphanumeric",
    enableGrouping: true,
  }),

  // ── Labels ─────────────────────────────────────────────────────────────────
  columnHelper.display({
    id: "labels",
    header: "Labels",
    size: 160,
    enableSorting: false,
    cell: ({ row, table }) => {
      const meta = table.options.meta?.issueListMeta;
      if (!meta)
        return <span className="text-xs text-muted-foreground">—</span>;
      const labels = meta.getIssueLabels(row.original.id);
      if (labels.length === 0)
        return <span className="text-xs text-muted-foreground">—</span>;
      const visible = labels.slice(0, 3);
      const overflow = labels.length - visible.length;
      return (
        <div className="flex items-center gap-1 flex-wrap">
          {visible.map((label) => (
            <span
              key={label.id}
              className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-foreground"
            >
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: label.color }}
              />
              {label.name}
            </span>
          ))}
          {overflow > 0 && (
            <span className="text-[10px] text-muted-foreground">
              +{overflow}
            </span>
          )}
        </div>
      );
    },
  }),

  // ── Due date ───────────────────────────────────────────────────────────────
  columnHelper.accessor("due_date", {
    id: "due_date",
    header: "Due date",
    size: 110,
    cell: (info) => {
      const val = info.getValue();
      if (!val) return <span className="text-xs text-muted-foreground">—</span>;
      const date = new Date(val);
      const isOverdue = date < new Date();
      return (
        <span
          className={cn(
            "text-xs",
            isOverdue ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {date.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      );
    },
    sortingFn: "datetime",
  }),

  // ── Created at ─────────────────────────────────────────────────────────────
  columnHelper.accessor("created_at", {
    id: "created_at",
    header: "Created",
    size: 110,
    cell: (info) => {
      const val = info.getValue();
      if (!val) return null;
      return (
        <span className="text-xs text-muted-foreground">
          {new Date(val).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      );
    },
    sortingFn: "datetime",
  }),
];
