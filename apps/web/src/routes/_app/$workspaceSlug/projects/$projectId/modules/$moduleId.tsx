// ─── Module Detail Page ───────────────────────────────────────────────────────
//
// Shows module info (name, description, date range, status), progress bar,
// stats row, and the list of issues in the module. Module data + issues are
// fetched via REST (not Electric-synced). States come from TanStack DB
// project-scoped collections for colored state dots. The project identifier
// is pulled from the workspace-scoped projects collection for sequence IDs.
//
// Module has `targetDate` (not `endDate`) and 5 statuses:
// backlog, in_progress, paused, completed, cancelled.
// Progress is computed client-side from issue completion ratio.

import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Calendar, Layers, Inbox } from "lucide-react";
import { api } from "@/lib/api-client";
import { useWorkspaceMembers } from "@/hooks/use-workspace-members";
import { useWorkspace } from "@/contexts/workspace-context";
import { useSession } from "@/lib/auth-client";
import { useDb } from "@/hooks/use-db";
import { createProjectCollections } from "@/lib/db";
import type { StateRow, ProjectRow } from "@/lib/db";
import { ROUTES } from "@/lib/routes";
import { PRIORITY_CONFIG } from "@/components/issue-list/issue-list-columns";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { Issue, ModuleStatus } from "@planr/schemas";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/modules/$moduleId",
)({
  component: ModuleDetailPage,
});

// ─── Status badge variant mapping ────────────────────────────────────────────

const STATUS_VARIANT: Record<
  ModuleStatus,
  "secondary" | "default" | "outline" | "destructive"
> = {
  backlog: "secondary",
  in_progress: "default",
  paused: "outline",
  completed: "outline",
  cancelled: "destructive",
};

const STATUS_LABEL: Record<ModuleStatus, string> = {
  backlog: "Backlog",
  in_progress: "In Progress",
  paused: "Paused",
  completed: "Completed",
  cancelled: "Cancelled",
};

// ─── Loading skeleton ────────────────────────────────────────────────────────

function ModuleSkeleton() {
  return (
    <main className="flex h-full flex-col">
      <div className="shrink-0 space-y-4 border-b border-border px-6 py-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-48" />
        <div className="flex items-center gap-4">
          <Skeleton className="h-2 flex-1 rounded-full" />
          <Skeleton className="h-4 w-10" />
        </div>
      </div>
      <div className="flex-1 space-y-1 px-6 py-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={`skeleton-${
              // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton list
              i
            }`}
            className="flex items-center gap-3 px-2 py-2.5"
          >
            <Skeleton className="size-2 shrink-0 rounded-full" />
            <Skeleton className="h-3.5 w-16 shrink-0" />
            <Skeleton className="h-3.5 flex-1" />
            <Skeleton className="size-6 shrink-0 rounded-full" />
          </div>
        ))}
      </div>
    </main>
  );
}

// ─── Issue row ───────────────────────────────────────────────────────────────

interface IssueRowProps {
  issue: Issue;
  workspaceSlug: string;
  stateMap: Map<string, StateRow>;
  memberMap: ReturnType<typeof useWorkspaceMembers>;
  projectIdentifier: string;
}

function IssueRow({
  issue,
  workspaceSlug,
  stateMap,
  memberMap,
  projectIdentifier,
}: IssueRowProps) {
  const state = issue.stateId ? stateMap.get(issue.stateId) : null;
  const priority = PRIORITY_CONFIG[issue.priority];
  const assignee = issue.assigneeId ? memberMap.get(issue.assigneeId) : null;

  return (
    <Link
      to={ROUTES.issueDetail}
      params={{
        workspaceSlug,
        projectId: issue.projectId,
        issueId: issue.id,
      }}
      className={cn(
        "group flex items-center gap-3 rounded-md px-3 py-2.5 text-left",
        "transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {/* State dot */}
      {state ? (
        <span
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: state.color }}
          title={state.name}
          aria-label={`State: ${state.name}`}
        />
      ) : (
        <span
          className="size-2 shrink-0 rounded-full bg-muted-foreground/30"
          title="No state"
          aria-label="No state"
        />
      )}

      {/* Sequence ID */}
      <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
        {projectIdentifier}-{issue.sequenceNumber}
      </span>

      {/* Title */}
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
        {issue.title}
      </span>

      {/* Priority indicator */}
      <span
        className={cn("size-2 shrink-0 rounded-full", priority.dotClass)}
        title={priority.label}
        aria-label={`Priority: ${priority.label}`}
      />

      {/* Assignee avatar */}
      {assignee ? (
        <Avatar size="sm">
          {assignee.image && <AvatarImage src={assignee.image} />}
          <AvatarFallback>
            {assignee.name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      ) : (
        <span className="size-6 shrink-0" />
      )}
    </Link>
  );
}

// ─── Page component ──────────────────────────────────────────────────────────

function ModuleDetailPage() {
  const { moduleId, projectId, workspaceSlug } = Route.useParams();
  const { state: ws } = useWorkspace();
  const { data: session } = useSession();
  const { collections } = useDb();
  const memberMap = useWorkspaceMembers();

  // ─── Fetch module info via REST ─────────────────────────────────────────
  const { data: moduleRes, isLoading: moduleLoading } =
    api.modules.get.useQuery(["module", moduleId], {
      params: { workspaceSlug, projectId, moduleId },
    });
  const mod = moduleRes?.status === 200 ? moduleRes.body : null;

  // ─── Fetch module issues via REST ───────────────────────────────────────
  const { data: issuesRes, isLoading: issuesLoading } =
    api.modules.listIssues.useQuery(["module-issues", moduleId], {
      params: { workspaceSlug, projectId, moduleId },
    });
  const issues: Issue[] = issuesRes?.status === 200 ? issuesRes.body : [];

  // ─── Project identifier from workspace collections ─────────────────────
  const { data: allProjectsRaw } = useLiveQuery(
    () => collections?.projects ?? null,
    [collections?.projects],
  );
  const allProjects = allProjectsRaw as ProjectRow[] | undefined;

  const projectIdentifier = useMemo(() => {
    if (!allProjects) return "";
    const project = allProjects.find((p) => p.id === projectId);
    return project?.identifier ?? "";
  }, [allProjects, projectId]);

  // ─── States from project-scoped collection ─────────────────────────────
  const workspaceId = ws.activeOrganizationId;
  const userId = session?.user?.id;

  const projectCollections = useMemo(() => {
    if (!workspaceId || !userId) return null;
    return createProjectCollections(projectId, workspaceId, userId);
  }, [projectId, workspaceId, userId]);

  const { data: statesRaw } = useLiveQuery(
    () => projectCollections?.states ?? null,
    [projectCollections?.states],
  );
  const states = statesRaw as StateRow[] | undefined;

  const stateMap = useMemo(() => {
    const map = new Map<string, StateRow>();
    (states ?? []).forEach((s) => map.set(s.id, s));
    return map;
  }, [states]);

  // ─── Computed stats ────────────────────────────────────────────────────
  const completedCount = useMemo(
    () => issues.filter((i) => i.completedAt !== null).length,
    [issues],
  );
  const totalCount = issues.length;
  const progressPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // ─── Loading state ─────────────────────────────────────────────────────
  if (moduleLoading || issuesLoading) {
    return <ModuleSkeleton />;
  }

  // ─── Module not found ──────────────────────────────────────────────────
  if (!mod) {
    return (
      <main className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <Layers className="size-12 text-muted-foreground/25" />
        <div className="space-y-1">
          <p className="font-medium text-foreground">Module not found</p>
          <p className="text-sm text-muted-foreground">
            The module you are looking for does not exist or has been deleted.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={
            <Link to={ROUTES.project} params={{ workspaceSlug, projectId }} />
          }
        >
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back to project
        </Button>
      </main>
    );
  }

  return (
    <main className="flex h-full flex-col">
      {/* ─── Header ────────────────────────────────────────────────────────── */}
      <div className="shrink-0 space-y-3 border-b border-border px-6 py-5">
        {/* Back link */}
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2"
          render={
            <Link to={ROUTES.project} params={{ workspaceSlug, projectId }} />
          }
        >
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back to project
        </Button>

        {/* Module name + status */}
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold text-foreground">{mod.name}</h1>
          <Badge
            variant={STATUS_VARIANT[mod.status as keyof typeof STATUS_VARIANT]}
          >
            {STATUS_LABEL[mod.status as keyof typeof STATUS_LABEL]}
          </Badge>
        </div>

        {/* Description */}
        {mod.description && (
          <p className="text-sm text-muted-foreground">{mod.description}</p>
        )}

        {/* Date range */}
        {(mod.startDate || mod.targetDate) && (
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Calendar className="size-3.5" />
            <span>
              {mod.startDate
                ? format(parseISO(mod.startDate), "MMM d, yyyy")
                : "No start date"}
              {" \u2014 "}
              {mod.targetDate
                ? format(parseISO(mod.targetDate), "MMM d, yyyy")
                : "No target date"}
            </span>
          </div>
        )}

        {/* Progress bar */}
        <div className="flex items-center gap-3">
          <Progress value={progressPercent} className="flex-1" />
          <span className="shrink-0 text-sm font-medium text-muted-foreground">
            {progressPercent}%
          </span>
        </div>

        {/* Stats row */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span>
            <span className="font-medium text-foreground">{totalCount}</span>{" "}
            {totalCount === 1 ? "issue" : "issues"}
          </span>
          <span className="text-border">|</span>
          <span>
            <span className="font-medium text-foreground">
              {completedCount}
            </span>{" "}
            completed
          </span>
          {totalCount > 0 && (
            <>
              <span className="text-border">|</span>
              <span>
                <span className="font-medium text-foreground">
                  {progressPercent}%
                </span>{" "}
                done
              </span>
            </>
          )}
        </div>
      </div>

      {/* ─── Issues list ───────────────────────────────────────────────────── */}
      {issues.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <Inbox className="size-12 text-muted-foreground/25" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              No issues in this module
            </p>
            <p className="text-sm text-muted-foreground">
              Add issues to this module to start tracking progress.
            </p>
          </div>
        </div>
      ) : (
        <ScrollArea className="flex-1">
          <div className="px-4 py-2">
            {issues.map((issue) => (
              <IssueRow
                key={issue.id}
                issue={issue}
                workspaceSlug={workspaceSlug}
                stateMap={stateMap}
                memberMap={memberMap}
                projectIdentifier={projectIdentifier}
              />
            ))}
          </div>
        </ScrollArea>
      )}
    </main>
  );
}
