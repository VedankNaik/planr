// ─── IssueAiPanel ──────────────────────────────────────────────────────────────
// AI assistance buttons: generate description, suggest priority, break down into
// sub-tasks. Each button calls the ai contract endpoint and surfaces the result
// via a toast or applies it directly to the issue.

import { useState } from "react";
import { Sparkles, Wand2, ListPlus, BarChart2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { api } from "@/lib/api-client";
import type { IssueRow } from "@/lib/db";

// ─── Props ─────────────────────────────────────────────────────────────────────

interface IssueAiPanelProps {
  issue: IssueRow;
  workspaceSlug: string;
  projectId: string;
  onDescriptionGenerated: (html: string) => void;
  onPriorityApplied: (priority: IssueRow["priority"]) => void;
  onSubTasksGenerated: (
    subTasks: Array<{ title: string; description: string }>,
  ) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function IssueAiPanel({
  issue,
  onDescriptionGenerated,
  onPriorityApplied,
  onSubTasksGenerated,
}: IssueAiPanelProps) {
  const [open, setOpen] = useState(false);

  const { mutate: generateIssue, isPending: generatingDesc } =
    api.ai.generateIssue.useMutation();
  const { mutate: suggestPriority, isPending: suggestingPriority } =
    api.ai.suggestPriority.useMutation();
  const { mutate: breakdownIssue, isPending: breakingDown } =
    api.ai.breakdownIssue.useMutation();

  const isAnyLoading = generatingDesc || suggestingPriority || breakingDown;

  const handleGenerateDescription = () => {
    generateIssue(
      {
        body: {
          prompt: issue.title,
          projectId: issue.project_id,
        },
      },
      {
        onSuccess: (res) => {
          if (res.status === 200 && res.body.description) {
            // Convert plain text to HTML paragraph
            const html = res.body.description
              .split("\n\n")
              .map((p: string) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
              .join("");
            onDescriptionGenerated(html);
            toast.success("Description generated. Review and save.");
          }
        },
        onError: () => toast.error("Failed to generate description."),
      },
    );
  };

  const handleSuggestPriority = () => {
    suggestPriority(
      {
        body: {
          title: issue.title,
          description: issue.description ?? undefined,
        },
      },
      {
        onSuccess: (res) => {
          if (res.status === 200) {
            onPriorityApplied(res.body.priority);
            toast.success(
              `Priority set to ${res.body.priority}. Reason: ${res.body.reasoning}`,
            );
          }
        },
        onError: () => toast.error("Failed to suggest priority."),
      },
    );
  };

  const handleBreakdown = () => {
    breakdownIssue(
      { body: { issueId: issue.id } },
      {
        onSuccess: (res) => {
          if (res.status === 200 && res.body.subTasks.length > 0) {
            onSubTasksGenerated(res.body.subTasks);
            toast.success(
              `${res.body.subTasks.length} sub-tasks suggested. Creating…`,
            );
          } else {
            toast.info("No sub-tasks suggested for this issue.");
          }
        },
        onError: () => toast.error("Failed to break down issue."),
      },
    );
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="inline-flex w-full h-8 gap-2 items-center rounded-lg px-2 text-xs font-medium hover:bg-muted hover:text-foreground transition-colors">
        <Sparkles className="size-3.5 text-primary" />
        <span>AI Assistance</span>
        <span className="ml-auto text-muted-foreground text-[10px]">
          {open ? "hide" : "show"}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-1 pt-1 pb-2">
          {/* Generate description */}
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-2 text-xs justify-start px-3"
            onClick={handleGenerateDescription}
            disabled={isAnyLoading}
          >
            {generatingDesc ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Wand2 className="size-3.5 text-muted-foreground" />
            )}
            Generate description
          </Button>

          {/* Suggest priority */}
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-2 text-xs justify-start px-3"
            onClick={handleSuggestPriority}
            disabled={isAnyLoading}
          >
            {suggestingPriority ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <BarChart2 className="size-3.5 text-muted-foreground" />
            )}
            Suggest priority
          </Button>

          {/* Break down into sub-tasks */}
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-2 text-xs justify-start px-3"
            onClick={handleBreakdown}
            disabled={isAnyLoading}
          >
            {breakingDown ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <ListPlus className="size-3.5 text-muted-foreground" />
            )}
            Break down into sub-tasks
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
