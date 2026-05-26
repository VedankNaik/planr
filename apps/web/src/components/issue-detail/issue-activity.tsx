// ─── IssueActivity ─────────────────────────────────────────────────────────────
// Activity timeline rendered from the synced TanStack DB activities collection.
// Shows human-readable descriptions of what changed (verb + field + value).

import { formatDistanceToNow } from "date-fns";
import { Activity } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { ActivityRow } from "@/lib/db";

// ─── Activity verb → human label ──────────────────────────────────────────────

function describeActivity(activity: ActivityRow): string {
  const verb = activity.verb;
  const newVal = activity.new_value
    ? (() => {
        try {
          return JSON.parse(activity.new_value);
        } catch {
          return activity.new_value;
        }
      })()
    : null;

  const map: Record<string, (nv: unknown) => string> = {
    issue_created: () => "created this issue",
    issue_updated_title: (nv) =>
      `updated the title to "${typeof nv === "object" && nv !== null ? (nv as Record<string, string>).title : nv}"`,
    issue_updated_state: () => "changed the status",
    issue_updated_priority: (nv) =>
      `set priority to ${typeof nv === "object" && nv !== null ? (nv as Record<string, string>).priority : nv}`,
    issue_updated_assignee: (nv) =>
      nv ? "assigned the issue" : "removed the assignee",
    issue_updated_due_date: (nv) =>
      nv ? "set a due date" : "removed the due date",
    issue_updated_description: () => "updated the description",
    issue_updated_labels: () => "updated the labels",
    issue_updated_estimate: () => "updated the estimate",
    comment_created: () => "added a comment",
    comment_updated: () => "edited a comment",
    comment_deleted: () => "deleted a comment",
  };

  const fn = map[verb];
  if (fn) return fn(newVal);

  // Fallback: convert snake_case verb to human words
  return verb.replace(/_/g, " ");
}

// ─── Props ─────────────────────────────────────────────────────────────────────

interface IssueActivityProps {
  activities: ActivityRow[];
  isLoading?: boolean;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function IssueActivity({ activities, isLoading }: IssueActivityProps) {
  const sorted = [...activities].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  return (
    <section className="space-y-4">
      <h3 className="text-sm font-medium text-foreground">Activity</h3>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 items-center">
              <Skeleton className="size-6 rounded-full shrink-0" />
              <Skeleton className="h-3 flex-1 max-w-[70%]" />
              <Skeleton className="h-3 w-16 shrink-0" />
            </div>
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2">No activity yet.</p>
      ) : (
        <div className="space-y-1">
          {sorted.map((activity) => (
            <div key={activity.id} className="flex items-center gap-3 py-1">
              {/* Actor avatar */}
              <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted">
                <Activity className="size-3 text-muted-foreground" />
              </div>

              {/* Description */}
              <p className="flex-1 text-xs text-muted-foreground min-w-0">
                <span className="font-medium text-foreground">
                  {activity.actor_id.slice(0, 8)}…
                </span>{" "}
                {describeActivity(activity)}
              </p>

              {/* Timestamp */}
              <span className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                {formatDistanceToNow(new Date(activity.created_at), {
                  addSuffix: true,
                })}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
