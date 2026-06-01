// ─── My Issues Page ────────────────────────────────────────────────────────────
//
// Full-page list of issues assigned to the current user across all projects in
// the workspace. Issues are grouped by project (sorted alphabetically) and
// display priority, sequence ID, title, project badge, and due date.
//
// Data flow:
//   - Issues + projects pulled from TanStack DB workspace collections
//   - Filtered to assignee_id === session.user.id
//   - Grouped by project_id, then sorted by project name
//
// State names are intentionally omitted — states are project-scoped and
// require per-project collection setup (approach a from the task spec).

import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { format, isPast, parseISO } from "date-fns";
import { CheckCircle2 } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { useDb } from "@/hooks/use-db";
import { ROUTES } from "@/lib/routes";
import { PRIORITY_CONFIG } from "@/components/issue-list/issue-list-columns";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { IssueRow, ProjectRow } from "@/lib/db";

export const Route = createFileRoute("/_app/$workspaceSlug/my-issues")({
  component: MyIssuesPage,
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDueDate(iso: string): { label: string; overdue: boolean } {
  try {
    const date = parseISO(iso);
    return {
      label: `Due ${format(date, "MMM d")}`,
      overdue: isPast(date),
    };
  } catch {
    return { label: "", overdue: false };
  }
}

// ─── Due date badge ───────────────────────────────────────────────────────────

function DueDateBadge({ iso }: { iso: string }) {
  const { label, overdue } = formatDueDate(iso);
  if (!label) return null;
  return (
    <span
      className={cn(
        "shrink-0 text-xs",
        overdue ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {label}
    </span>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function IssueSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <Skeleton className="size-2 shrink-0 rounded-full" />
      <Skeleton className="h-3.5 w-14 shrink-0" />
      <Skeleton className="h-3.5 flex-1" />
      <Skeleton className="h-5 w-16 rounded-full" />
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-1 px-2 py-2">
      {/* Two fake project groups */}
      <Skeleton className="mx-2 mb-2 h-4 w-32" />
      {Array.from({ length: 3 }).map((_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton list
        <IssueSkeleton key={i} />
      ))}
      <div className="pt-2">
        <Skeleton className="mx-2 mb-2 h-4 w-24" />
        {Array.from({ length: 3 }).map((_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton list
          <IssueSkeleton key={`b${i}`} />
        ))}
      </div>
    </div>
  );
}

// ─── Single issue row ─────────────────────────────────────────────────────────

interface IssueItemProps {
  issue: IssueRow;
  project: ProjectRow;
  workspaceSlug: string;
}

function IssueItem({ issue, project, workspaceSlug }: IssueItemProps) {
  const priority = PRIORITY_CONFIG[issue.priority];

  return (
    <Link
      to={ROUTES.issueDetail}
      params={{
        workspaceSlug,
        projectId: issue.project_id,
        issueId: issue.id,
      }}
      className={cn(
        "group flex items-center gap-3 rounded-md px-4 py-2.5 text-left",
        "transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {/* Priority dot */}
      <span
        className={cn("size-2 shrink-0 rounded-full", priority.dotClass)}
        title={priority.label}
        aria-label={`Priority: ${priority.label}`}
      />

      {/* Sequence ID */}
      <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">
        {project.identifier}-{issue.sequence_id}
      </span>

      {/* Title */}
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
        {issue.title}
      </span>

      {/* Project badge */}
      <Badge variant="secondary" className="shrink-0 text-xs">
        {project.name}
      </Badge>

      {/* Due date */}
      {issue.due_date && <DueDateBadge iso={issue.due_date} />}
    </Link>
  );
}

// ─── Project group ────────────────────────────────────────────────────────────

interface ProjectGroupProps {
  project: ProjectRow;
  issues: IssueRow[];
  workspaceSlug: string;
  isLast: boolean;
}

function ProjectGroup({
  project,
  issues,
  workspaceSlug,
  isLast,
}: ProjectGroupProps) {
  return (
    <div>
      {/* Group header */}
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-background/95 px-4 py-2 backdrop-blur-sm">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {project.name}
        </span>
        <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
          {issues.length}
        </Badge>
      </div>

      {/* Issue rows */}
      <div className="mb-1 px-2">
        {issues.map((issue) => (
          <IssueItem
            key={issue.id}
            issue={issue}
            project={project}
            workspaceSlug={workspaceSlug}
          />
        ))}
      </div>

      {!isLast && <Separator className="mx-4 my-2 w-auto" />}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function MyIssuesPage() {
  const { workspaceSlug } = Route.useParams();
  const { data: session } = useSession();
  const { collections } = useDb();

  // Live queries — reactive via TanStack DB / Electric sync
  const { data: allIssues, isLoading: issuesLoading } = useLiveQuery(
    () => collections?.issues ?? null,
    [collections?.issues],
  );

  const { data: allProjects, isLoading: projectsLoading } = useLiveQuery(
    () => collections?.projects ?? null,
    [collections?.projects],
  );

  const isLoading = issuesLoading || projectsLoading || !session;

  // Build project map for O(1) lookups
  const projectMap = useMemo(() => {
    const map = new Map<string, ProjectRow>();
    (allProjects ?? []).forEach((p) => map.set(p.id, p));
    return map;
  }, [allProjects]);

  // Filter issues assigned to current user
  const userId = session?.user?.id;
  const myIssues = useMemo<IssueRow[]>(() => {
    if (!userId || !allIssues) return [];
    return allIssues.filter((i) => i.assignee_id === userId);
  }, [allIssues, userId]);

  // Group by project, sorted alphabetically by project name
  const groups = useMemo<{ project: ProjectRow; issues: IssueRow[] }[]>(() => {
    const byProject = new Map<string, IssueRow[]>();
    myIssues.forEach((issue) => {
      const existing = byProject.get(issue.project_id) ?? [];
      existing.push(issue);
      byProject.set(issue.project_id, existing);
    });

    return Array.from(byProject.entries())
      .map(([projectId, issues]) => ({
        project: projectMap.get(projectId),
        issues,
      }))
      .filter(
        (g): g is { project: ProjectRow; issues: IssueRow[] } =>
          g.project !== undefined,
      )
      .sort((a, b) => a.project.name.localeCompare(b.project.name));
  }, [myIssues, projectMap]);

  return (
    <main className="flex h-full flex-col">
      {/* Page header */}
      <div className="shrink-0 border-b border-border px-6 py-4">
        <h1 className="text-lg font-semibold">My Issues</h1>
        {!isLoading && (
          <p className="text-sm text-muted-foreground">
            {myIssues.length === 0
              ? "No issues assigned to you"
              : `${myIssues.length} issue${myIssues.length === 1 ? "" : "s"} across ${groups.length} project${groups.length === 1 ? "" : "s"}`}
          </p>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex-1 overflow-hidden">
          <LoadingSkeleton />
        </div>
      ) : myIssues.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <CheckCircle2 className="size-12 text-muted-foreground/25" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">All caught up!</p>
            <p className="text-sm text-muted-foreground">
              No issues are currently assigned to you.
            </p>
          </div>
        </div>
      ) : (
        <ScrollArea className="flex-1">
          <div className="py-2">
            {groups.map((group, index) => (
              <ProjectGroup
                key={group.project.id}
                project={group.project}
                issues={group.issues}
                workspaceSlug={workspaceSlug}
                isLast={index === groups.length - 1}
              />
            ))}
          </div>
        </ScrollArea>
      )}
    </main>
  );
}
