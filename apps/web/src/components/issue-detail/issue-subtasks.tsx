// ─── IssueSubtasks ─────────────────────────────────────────────────────────────
// Checklist of child issues (parent_id = this issue's id). Each row links to
// the child issue detail and shows a state-change checkbox (complete/reopen).

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, CheckSquare, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { IssueRow, StateRow } from "@/lib/db";
import { api } from "@/lib/api-client";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

// ─── Props ─────────────────────────────────────────────────────────────────────

interface IssueSubtasksProps {
  parentIssueId: string;
  subtasks: IssueRow[];
  states: StateRow[];
  isLoading?: boolean;
  workspaceSlug: string;
  projectId: string;
  defaultStateId?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function IssueSubtasks({
  parentIssueId,
  subtasks,
  states,
  isLoading,
  workspaceSlug,
  projectId,
  defaultStateId,
}: IssueSubtasksProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const { mutate: createIssue, isPending: creating } =
    api.issues.create.useMutation();
  const { mutate: updateIssue } = api.issues.update.useMutation();

  const completedStateId = states.find((s) => s.type === "completed")?.id;

  const handleCreate = () => {
    const title = newTitle.trim();
    if (!title || !defaultStateId) return;

    createIssue(
      {
        params: { workspaceSlug, projectId },
        body: {
          title,
          stateId: defaultStateId,
          parentId: parentIssueId,
        },
      },
      {
        onSuccess: () => {
          setNewTitle("");
          setShowNewForm(false);
          toast.success("Sub-task created.");
        },
        onError: () => toast.error("Failed to create sub-task."),
      },
    );
  };

  const toggleComplete = (issue: IssueRow) => {
    const currentState = states.find((s) => s.id === issue.state_id);
    const isCompleted = currentState?.type === "completed";
    const targetStateId = isCompleted ? defaultStateId : completedStateId;
    if (!targetStateId) return;

    updateIssue(
      {
        params: { workspaceSlug, projectId, issueId: issue.id },
        body: { stateId: targetStateId },
      },
      {
        onError: () => toast.error("Failed to update sub-task."),
      },
    );
  };

  const completedCount = subtasks.filter((issue) => {
    const s = states.find((st) => st.id === issue.state_id);
    return s?.type === "completed";
  }).length;

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground">
          Sub-tasks
          {subtasks.length > 0 && (
            <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">
              {completedCount}/{subtasks.length}
            </span>
          )}
        </h3>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 text-xs gap-1"
          onClick={() => setShowNewForm(true)}
        >
          <Plus className="size-3" />
          Add
        </Button>
      </div>

      {/* Progress bar */}
      {subtasks.length > 0 && (
        <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${(completedCount / subtasks.length) * 100}%` }}
          />
        </div>
      )}

      {/* Subtask list */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-8 w-full rounded-md" />
          ))}
        </div>
      ) : (
        <div className="space-y-0.5">
          {subtasks.map((issue) => {
            const state = states.find((s) => s.id === issue.state_id);
            const isCompleted = state?.type === "completed";

            return (
              <div
                key={issue.id}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent/40 group"
              >
                <button
                  type="button"
                  className="shrink-0 text-muted-foreground hover:text-primary transition-colors"
                  onClick={() => toggleComplete(issue)}
                  aria-label={isCompleted ? "Reopen" : "Complete"}
                >
                  {isCompleted ? (
                    <CheckSquare className="size-4 text-primary" />
                  ) : (
                    <Square className="size-4" />
                  )}
                </button>

                <Link
                  to={ROUTES.issueDetail}
                  params={{ workspaceSlug, projectId, issueId: issue.id }}
                  className={cn(
                    "flex-1 text-sm truncate hover:underline",
                    isCompleted && "line-through text-muted-foreground",
                  )}
                >
                  <span className="font-mono text-xs text-muted-foreground mr-1.5">
                    {issue.sequence_id}
                  </span>
                  {issue.title}
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* New sub-task form */}
      {showNewForm && (
        <div className="flex items-center gap-2">
          <Input
            autoFocus
            placeholder="Sub-task title…"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="h-8 text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter") handleCreate();
              if (e.key === "Escape") {
                setShowNewForm(false);
                setNewTitle("");
              }
            }}
          />
          <Button
            size="sm"
            className="h-8 text-xs shrink-0"
            onClick={handleCreate}
            disabled={creating || !newTitle.trim()}
          >
            Add
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs shrink-0"
            onClick={() => {
              setShowNewForm(false);
              setNewTitle("");
            }}
          >
            Cancel
          </Button>
        </div>
      )}
    </section>
  );
}
