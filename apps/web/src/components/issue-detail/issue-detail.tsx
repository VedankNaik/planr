// ─── IssueDetail ──────────────────────────────────────────────────────────────
// Full issue detail page component. Two-column layout:
//   Left:  editable title, TipTap description editor, sub-tasks, comments, activity
//   Right: metadata sidebar (state, priority, assignee, labels, due date, AI)
//
// Data sources:
//   - Issue, states, members, labels, comments, activities: TanStack DB (Electric sync)
//   - Mutations: ts-rest api client (REST)
//
// Auto-save: title and description debounce 1000ms then call api.issues.update.

import {
  use,
  useCallback,
  useMemo,
  useState,
  useRef,
  useEffect,
  lazy,
  Suspense,
} from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { useDebouncedCallback } from "@tanstack/react-pacer";
import { ArrowLeft, Loader2, Trash2 } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { DatabaseContext } from "@/lib/database-context";
import {
  createProjectCollections,
  type IssueRow,
  type StateRow,
  type LabelRow,
  type WorkspaceMemberRow,
  type CycleRow,
  type ProjectModuleRow,
  type CommentRow,
  type ActivityRow,
} from "@/lib/db";
import { useWorkspace } from "@/contexts/workspace-context";
import { useSession } from "@/lib/auth-client";
import { api } from "@/lib/api-client";
import { useWorkspaceMembers } from "@/hooks/use-workspace-members";
import { ROUTES } from "@/lib/routes";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";

const RichTextEditor = lazy(() =>
  import("./rich-text-editor").then((m) => ({ default: m.RichTextEditor })),
);
import { IssueMetadata } from "./issue-metadata";
import { IssueSubtasks } from "./issue-subtasks";
import { IssueComments } from "./issue-comments";
import { IssueActivity } from "./issue-activity";
import { IssueAiPanel } from "./issue-ai-panel";
import { IssueAttachments } from "./issue-attachments";
import type { MentionItem } from "./mention-list";

// ─── Props ─────────────────────────────────────────────────────────────────────

interface IssueDetailProps {
  issueId: string;
  projectId: string;
  workspaceSlug: string;
}

// ─── EditableTitle ─────────────────────────────────────────────────────────────

function EditableTitle({
  value,
  onChange,
}: {
  value: string;
  onChange: (title: string) => void;
}) {
  // draft is only meaningful while editing; capture `value` on entry so the
  // text area starts from the current server state without any effect sync.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  // Keep a ref to the latest `value` so the event listener below never closes
  // over a stale value while still registering only once.
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  });

  const startEditing = () => {
    setDraft(value); // snapshot current value when user clicks to edit
    setEditing(true);
  };

  // Listen for the global `E` shortcut dispatched by useKeyboardShortcuts.
  // Uses valueRef so it always reads the latest value without re-registering.
  useEffect(() => {
    function handleEditTitle() {
      setDraft(valueRef.current);
      setEditing(true);
    }
    window.addEventListener("planr:edit-title", handleEditTitle);
    return () =>
      window.removeEventListener("planr:edit-title", handleEditTitle);
  }, []);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) {
      onChange(trimmed);
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <textarea
        autoFocus
        value={draft}
        rows={2}
        className="w-full resize-none text-2xl font-semibold leading-snug bg-transparent outline-none focus:outline-none text-foreground placeholder:text-muted-foreground"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            commit();
          }
          if (e.key === "Escape") {
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <h1
      className="text-2xl font-semibold leading-snug text-foreground cursor-text hover:text-foreground/90 transition-colors"
      onClick={startEditing}
      title="Click to edit title"
    >
      {value || <span className="text-muted-foreground">Untitled issue</span>}
    </h1>
  );
}

// ─── IssueDetailSkeleton ───────────────────────────────────────────────────────

function IssueDetailSkeleton() {
  return (
    <div className="flex h-full overflow-hidden">
      {/* Main content skeleton */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 min-w-0">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-40 w-full" />
      </div>
      {/* Sidebar skeleton */}
      <div className="w-64 shrink-0 border-l border-border p-4 space-y-3 hidden lg:block">
        <Skeleton className="h-4 w-24" />
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

// ─── IssueDetail (main) ────────────────────────────────────────────────────────

export function IssueDetail({
  issueId,
  projectId,
  workspaceSlug,
}: IssueDetailProps) {
  const navigate = useNavigate();

  // ── Contexts ────────────────────────────────────────────────────────────────
  const dbCtx = use(DatabaseContext);
  const { state: workspaceState } = useWorkspace();
  const { data: session } = useSession();

  const workspaceId = workspaceState.activeOrganizationId;
  const currentUserId = session?.user.id ?? "";

  // ── Workspace member map (userId → name/email for @mentions) ─────────────────
  const memberMap = useWorkspaceMembers();

  // ── Project-scoped collections (states, cycles, modules) ─────────────────────
  const projectCollections = useMemo(() => {
    if (!workspaceId || !currentUserId) return null;
    return createProjectCollections(projectId, workspaceId, currentUserId);
  }, [projectId, workspaceId, currentUserId]);

  // ── Live data from TanStack DB ───────────────────────────────────────────────

  const { data: allIssuesRaw } = useLiveQuery(
    () => dbCtx?.collections?.issues ?? null,
    [dbCtx?.collections?.issues],
  );
  const { data: statesRaw } = useLiveQuery(
    () => projectCollections?.states ?? null,
    [projectCollections?.states],
  );
  const { data: membersRaw } = useLiveQuery(
    () => dbCtx?.collections?.workspaceMembers ?? null,
    [dbCtx?.collections?.workspaceMembers],
  );
  const { data: labelsRaw } = useLiveQuery(
    () => dbCtx?.collections?.labels ?? null,
    [dbCtx?.collections?.labels],
  );
  const { data: issueLabelsRaw } = useLiveQuery(
    () => dbCtx?.collections?.issueLabels ?? null,
    [dbCtx?.collections?.issueLabels],
  );
  const { data: commentsRaw } = useLiveQuery(
    () => dbCtx?.collections?.comments ?? null,
    [dbCtx?.collections?.comments],
  );
  const { data: activitiesRaw } = useLiveQuery(
    () => dbCtx?.collections?.activities ?? null,
    [dbCtx?.collections?.activities],
  );
  const { data: cyclesRaw } = useLiveQuery(
    () => projectCollections?.cycles ?? null,
    [projectCollections?.cycles],
  );
  const { data: modulesRaw } = useLiveQuery(
    () => projectCollections?.modules ?? null,
    [projectCollections?.modules],
  );
  const { data: cycleIssuesRaw } = useLiveQuery(
    () => dbCtx?.collections?.cycleIssues ?? null,
    [dbCtx?.collections?.cycleIssues],
  );
  const { data: moduleIssuesRaw } = useLiveQuery(
    () => dbCtx?.collections?.moduleIssues ?? null,
    [dbCtx?.collections?.moduleIssues],
  );

  // ── Derived data ─────────────────────────────────────────────────────────────

  const issue = useMemo(
    () =>
      ((allIssuesRaw ?? []) as IssueRow[]).find((i) => i.id === issueId) ??
      null,
    [allIssuesRaw, issueId],
  );

  const subtasks = useMemo(
    () =>
      ((allIssuesRaw ?? []) as IssueRow[]).filter(
        (i) => i.parent_id === issueId,
      ),
    [allIssuesRaw, issueId],
  );

  const states = useMemo(
    () =>
      [...((statesRaw ?? []) as StateRow[])].sort(
        (a, b) => a.position - b.position,
      ),
    [statesRaw],
  );

  const members = useMemo(
    () => (membersRaw ?? []) as WorkspaceMemberRow[],
    [membersRaw],
  );

  const projectLabels = useMemo(
    () =>
      ((labelsRaw ?? []) as LabelRow[]).filter(
        (l) => !l.project_id || l.project_id === projectId,
      ),
    [labelsRaw, projectId],
  );

  const issueLabels = useMemo(
    () =>
      ((issueLabelsRaw ?? []) as Array<{ issue_id: string; label_id: string }>)
        .filter((il) => il.issue_id === issueId)
        .map((il) => il.label_id),
    [issueLabelsRaw, issueId],
  );

  const issueComments = useMemo(
    () =>
      ((commentsRaw ?? []) as CommentRow[]).filter(
        (c) => c.issue_id === issueId,
      ),
    [commentsRaw, issueId],
  );

  const issueActivities = useMemo(
    () =>
      ((activitiesRaw ?? []) as ActivityRow[]).filter(
        (a) => a.issue_id === issueId,
      ),
    [activitiesRaw, issueId],
  );

  const cycles = useMemo(() => (cyclesRaw ?? []) as CycleRow[], [cyclesRaw]);
  const modules = useMemo(
    () => (modulesRaw ?? []) as ProjectModuleRow[],
    [modulesRaw],
  );

  // Current cycle/module for this issue
  const cycleId = useMemo(
    () =>
      (
        (cycleIssuesRaw ?? []) as Array<{ cycle_id: string; issue_id: string }>
      ).find((ci) => ci.issue_id === issueId)?.cycle_id ?? null,
    [cycleIssuesRaw, issueId],
  );

  const moduleId = useMemo(
    () =>
      (
        (moduleIssuesRaw ?? []) as Array<{
          module_id: string;
          issue_id: string;
        }>
      ).find((mi) => mi.issue_id === issueId)?.module_id ?? null,
    [moduleIssuesRaw, issueId],
  );

  // Mention items for @mention in TipTap
  // memberMap (from BA) carries the real name; fall back to email then truncated id
  const mentionItems = useMemo<MentionItem[]>(
    () =>
      members.map((m) => {
        const info = memberMap.get(m.user_id);
        const label = info?.name ?? info?.email ?? m.user_id.slice(0, 8);
        return { id: m.user_id, label };
      }),
    [members, memberMap],
  );

  // Default state for new issues (first state, usually Backlog)
  const defaultStateId = states[0]?.id;

  // ── Mutations ────────────────────────────────────────────────────────────────
  const { mutate: updateIssue } = api.issues.update.useMutation();
  const { mutate: deleteIssue, isPending: deleting } =
    api.issues.delete.useMutation();
  const { mutate: createIssue } = api.issues.create.useMutation();

  // ── Auto-save: title ─────────────────────────────────────────────────────────
  const [titleSaving, setTitleSaving] = useState(false);
  const debouncedSaveTitle = useDebouncedCallback(
    (title: string) => {
      if (!issue) return;
      setTitleSaving(true);
      updateIssue(
        {
          params: { workspaceSlug, projectId, issueId },
          body: { title },
        },
        {
          onSettled: () => setTitleSaving(false),
          onError: () => toast.error("Failed to save title."),
        },
      );
    },
    { wait: 800 },
  );

  // ── Auto-save: description ────────────────────────────────────────────────────
  const [descSaving, setDescSaving] = useState(false);
  const [descContent, setDescContent] = useState<string | null>(null);

  // Initialize descContent from issue once loaded
  const descInitialized = useRef(false);
  useEffect(() => {
    if (issue && !descInitialized.current) {
      setDescContent(issue.description ?? "");
      descInitialized.current = true;
    }
  }, [issue]);

  const debouncedSaveDescription = useDebouncedCallback(
    (html: string) => {
      if (!issue) return;
      setDescSaving(true);
      updateIssue(
        {
          params: { workspaceSlug, projectId, issueId },
          body: { description: html },
        },
        {
          onSettled: () => setDescSaving(false),
          onError: () => toast.error("Failed to save description."),
        },
      );
    },
    { wait: 1000 },
  );

  const handleDescriptionChange = useCallback(
    (html: string) => {
      setDescContent(html);
      debouncedSaveDescription(html);
    },
    [debouncedSaveDescription],
  );

  // ── Metadata updates ─────────────────────────────────────────────────────────
  const handleMetadataUpdate = useCallback(
    (patch: Record<string, unknown>) => {
      updateIssue(
        {
          params: { workspaceSlug, projectId, issueId },
          body: patch as Parameters<typeof updateIssue>[0]["body"],
        },
        {
          onError: () => toast.error("Failed to update issue."),
        },
      );
    },
    [updateIssue, workspaceSlug, projectId, issueId],
  );

  // ── Delete issue ─────────────────────────────────────────────────────────────
  const handleDelete = () => {
    deleteIssue(
      {
        params: { workspaceSlug, projectId, issueId },
        body: undefined,
      },
      {
        onSuccess: () => {
          toast.success("Issue deleted.");
          navigate({
            to: ROUTES.project,
            params: { workspaceSlug, projectId },
          });
        },
        onError: () => toast.error("Failed to delete issue."),
      },
    );
  };

  // ── AI: generate description ─────────────────────────────────────────────────
  const handleAiDescription = useCallback(
    (html: string) => {
      setDescContent(html);
      debouncedSaveDescription(html);
    },
    [debouncedSaveDescription],
  );

  // ── AI: priority suggestion ───────────────────────────────────────────────────
  const handleAiPriority = useCallback(
    (priority: IssueRow["priority"]) => {
      handleMetadataUpdate({ priority });
    },
    [handleMetadataUpdate],
  );

  // ── AI: breakdown into sub-tasks ─────────────────────────────────────────────
  const handleAiSubtasks = useCallback(
    (subTasks: Array<{ title: string; description: string }>) => {
      if (!defaultStateId) return;
      subTasks.forEach((st) => {
        createIssue(
          {
            params: { workspaceSlug, projectId },
            body: {
              title: st.title,
              description: st.description || undefined,
              stateId: defaultStateId,
              parentId: issueId,
            },
          },
          {
            onError: () =>
              toast.error(`Failed to create sub-task: ${st.title}`),
          },
        );
      });
    },
    [createIssue, workspaceSlug, projectId, issueId, defaultStateId],
  );

  // ── Keyboard shortcut: priority (1/2/3/4) ────────────────────────────────────
  useEffect(() => {
    function handleSetPriority(e: Event) {
      const priority = (e as CustomEvent<string>)
        .detail as IssueRow["priority"];
      if (priority) {
        handleMetadataUpdate({ priority });
      }
    }
    window.addEventListener("planr:set-priority", handleSetPriority);
    return () =>
      window.removeEventListener("planr:set-priority", handleSetPriority);
  }, [handleMetadataUpdate]);

  // ── Loading state ────────────────────────────────────────────────────────────
  if (!issue) {
    // Check if collections are loaded (non-null) but issue not found
    const collectionsLoaded = dbCtx?.collections !== null;
    if (collectionsLoaded && allIssuesRaw !== null) {
      return (
        <div className="flex h-full items-center justify-center">
          <div className="text-center space-y-2">
            <p className="text-lg font-medium">Issue not found</p>
            <p className="text-sm text-muted-foreground">
              This issue may have been deleted or you don&apos;t have access.
            </p>
            <Button
              variant="outline"
              size="sm"
              render={
                <Link
                  to={ROUTES.project}
                  params={{ workspaceSlug, projectId }}
                />
              }
            >
              Back to board
            </Button>
          </div>
        </div>
      );
    }
    return <IssueDetailSkeleton />;
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-full overflow-hidden bg-background">
      {/* ── Main content area ── */}
      <div className="flex-1 overflow-y-auto min-w-0">
        <div className="max-w-3xl mx-auto px-6 py-6 space-y-6">
          {/* Back navigation + sequence ID */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 text-xs text-muted-foreground px-2"
              render={
                <Link
                  to={ROUTES.project}
                  params={{ workspaceSlug, projectId }}
                />
              }
            >
              <ArrowLeft className="size-3.5" />
              Board
            </Button>
            <span className="text-muted-foreground/40">/</span>
            <span className="font-mono text-xs text-muted-foreground">
              {issue.sequence_id}
            </span>

            {/* Save indicators */}
            <div className="ml-auto flex items-center gap-2">
              {(titleSaving || descSaving) && (
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" />
                  Saving…
                </span>
              )}

              {/* Delete */}
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-destructive"
                onClick={handleDelete}
                disabled={deleting}
                aria-label="Delete issue"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>

          {/* Editable title */}
          <EditableTitle
            value={issue.title}
            onChange={(t) => debouncedSaveTitle(t)}
          />

          {/* Description editor */}
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">Description</p>
            {descContent !== null && (
              <Suspense
                fallback={<Skeleton className="min-h-30 w-full rounded-md" />}
              >
                <RichTextEditor
                  key={issueId} // remount when switching issues
                  content={descContent}
                  placeholder="Add a description… (supports @mentions, **bold**, `code`)"
                  mentionItems={mentionItems}
                  onChange={handleDescriptionChange}
                  className="min-h-30"
                />
              </Suspense>
            )}
          </div>

          <Separator />

          {/* Sub-tasks */}
          <IssueSubtasks
            parentIssueId={issueId}
            subtasks={subtasks}
            states={states}
            workspaceSlug={workspaceSlug}
            projectId={projectId}
            defaultStateId={defaultStateId}
          />

          <Separator />

          {/* Attachments */}
          <IssueAttachments
            workspaceSlug={workspaceSlug}
            projectId={projectId}
            issueId={issueId}
          />

          <Separator />

          {/* Comments */}
          <IssueComments
            comments={issueComments}
            workspaceSlug={workspaceSlug}
            projectId={projectId}
            issueId={issueId}
            currentUserId={currentUserId}
            mentionItems={mentionItems}
          />

          <Separator />

          {/* Activity */}
          <IssueActivity activities={issueActivities} />

          {/* Bottom padding for mobile */}
          <div className="h-16 lg:hidden" />
        </div>
      </div>

      {/* ── Metadata sidebar (desktop) ── */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-border overflow-y-auto">
        <div className="p-4 space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide pb-1">
            Properties
          </p>

          <IssueMetadata
            issue={issue}
            states={states}
            members={members}
            memberMap={memberMap}
            labels={projectLabels}
            issueLabels={issueLabels}
            cycles={cycles}
            modules={modules}
            cycleId={cycleId}
            moduleId={moduleId}
            onUpdate={handleMetadataUpdate}
          />

          <Separator className="my-2" />

          {/* AI assistance */}
          <IssueAiPanel
            issue={issue}
            workspaceSlug={workspaceSlug}
            projectId={projectId}
            onDescriptionGenerated={handleAiDescription}
            onPriorityApplied={handleAiPriority}
            onSubTasksGenerated={handleAiSubtasks}
          />

          <Separator className="my-2" />

          {/* Created / updated timestamps */}
          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Created</span>
              <span>
                {new Date(issue.created_at).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Updated</span>
              <span>
                {new Date(issue.updated_at).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
