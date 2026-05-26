// ─── Dashboard Page ────────────────────────────────────────────────────────────
//
// Workspace dashboard showing:
//   - Stat cards (total issues, completed, open, members)
//   - Issues by status donut chart (Recharts PieChart)
//   - Issues created over time bar chart (last 30 days)
//   - My Issues section (assigned to current user)
//   - Recent activity feed (last 10 activities)
//   - Member workload (issues per assignee)

import { use, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  CheckCircle2Icon,
  CircleIcon,
  ClockIcon,
  UsersIcon,
  ActivityIcon,
  UserCircleIcon,
  BarChartIcon,
} from "lucide-react";

import { useSession } from "@/lib/auth-client";
import { DatabaseContext } from "@/lib/database-context";
import { formatDate, formatRelativeTime } from "@/lib/format";
import { PRIORITY_CONFIG } from "@/components/issue-list/issue-list-columns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import type { IssueRow, ActivityRow, WorkspaceMemberRow } from "@/lib/db";

export const Route = createFileRoute("/_app/$workspaceSlug/")({
  component: DashboardPage,
});

// ─── Theme-aware chart colors ─────────────────────────────────────────────────

interface ChartColors {
  completed: string;
  inProgress: string;
  unstarted: string;
  urgent: string;
  high: string;
  medium: string;
  low: string;
  none: string;
  primary: string;
  secondary: string;
}

function readChartColors(): ChartColors {
  const style = getComputedStyle(document.documentElement);
  const get = (v: string) => style.getPropertyValue(v).trim();
  return {
    completed: get("--chart-completed"),
    inProgress: get("--chart-in-progress"),
    unstarted: get("--chart-unstarted"),
    urgent: get("--chart-urgent"),
    high: get("--chart-high"),
    medium: get("--chart-medium"),
    low: get("--chart-low"),
    none: get("--chart-none"),
    primary: get("--chart-primary"),
    secondary: get("--chart-secondary"),
  };
}

function useChartColors(): ChartColors {
  const [colors, setColors] = useState<ChartColors>(readChartColors);

  useEffect(() => {
    const observer = new MutationObserver(() => setColors(readChartColors()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  return colors;
}

// ─── Skeleton loaders ─────────────────────────────────────────────────────────

function StatCardSkeleton() {
  return (
    <Card>
      <CardContent className="pt-6">
        <Skeleton className="mb-2 h-4 w-24" />
        <Skeleton className="h-8 w-16" />
      </CardContent>
    </Card>
  );
}

function ChartSkeleton({ height = 300 }: { height?: number }) {
  return <Skeleton className="w-full rounded-md" style={{ height }} />;
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  description?: string;
}

function StatCard({ title, value, icon, description }: StatCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="mt-1 text-3xl font-bold">{value}</p>
            {description && (
              <p className="mt-1 text-xs text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <div className="text-muted-foreground">{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── DashboardPage ────────────────────────────────────────────────────────────

function DashboardPage() {
  const { workspaceSlug } = Route.useParams();
  const dbCtx = use(DatabaseContext);
  const { data: session } = useSession();
  const chartColors = useChartColors();
  const currentUserId = session?.user?.id;

  // ── Live data ────────────────────────────────────────────────────────────────
  const { data: issuesRaw, isLoading: issuesLoading } = useLiveQuery(
    () => dbCtx?.collections?.issues ?? null,
    [dbCtx?.collections?.issues],
  );

  const { data: activitiesRaw, isLoading: activitiesLoading } = useLiveQuery(
    () => dbCtx?.collections?.activities ?? null,
    [dbCtx?.collections?.activities],
  );

  const { data: membersRaw, isLoading: membersLoading } = useLiveQuery(
    () => dbCtx?.collections?.workspaceMembers ?? null,
    [dbCtx?.collections?.workspaceMembers],
  );

  const isLoading = issuesLoading || activitiesLoading || membersLoading;

  const issues = useMemo<IssueRow[]>(
    () => (issuesRaw ?? []) as IssueRow[],
    [issuesRaw],
  );

  const activities = useMemo<ActivityRow[]>(
    () => (activitiesRaw ?? []) as ActivityRow[],
    [activitiesRaw],
  );

  const members = useMemo<WorkspaceMemberRow[]>(
    () => (membersRaw ?? []) as WorkspaceMemberRow[],
    [membersRaw],
  );

  // ── Stat counts ──────────────────────────────────────────────────────────────
  const totalIssues = issues.length;
  const completedIssues = useMemo(
    () => issues.filter((i) => i.completed_at !== null).length,
    [issues],
  );
  const openIssues = totalIssues - completedIssues;
  const memberCount = members.length;

  // ── Status donut data ─────────────────────────────────────────────────────
  const statusDonutData = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    let unstarted = 0;

    for (const issue of issues) {
      if (issue.completed_at !== null) {
        completed++;
      } else if (issue.state_id !== null) {
        inProgress++;
      } else {
        unstarted++;
      }
    }

    return [
      { name: "Completed", value: completed },
      { name: "In Progress", value: inProgress },
      { name: "Unstarted", value: unstarted },
    ].filter((d) => d.value > 0);
  }, [issues]);

  // ── Issues by priority ────────────────────────────────────────────────────
  const priorityData = useMemo(() => {
    const counts: Record<IssueRow["priority"], number> = {
      urgent: 0,
      high: 0,
      medium: 0,
      low: 0,
      none: 0,
    };
    for (const issue of issues) {
      counts[issue.priority]++;
    }
    const priorityColorMap: Record<IssueRow["priority"], string> = {
      urgent: chartColors.urgent,
      high: chartColors.high,
      medium: chartColors.medium,
      low: chartColors.low,
      none: chartColors.none,
    };
    return (Object.entries(counts) as [IssueRow["priority"], number][])
      .filter(([, count]) => count > 0)
      .map(([priority, count]) => ({
        name: PRIORITY_CONFIG[priority].label,
        value: count,
        fill: priorityColorMap[priority],
      }));
  }, [issues, chartColors]);

  // ── Issues created over last 30 days ─────────────────────────────────────
  const createdOverTimeData = useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

    // Build map of date → count
    const dateMap = new Map<string, number>();
    for (let i = 0; i <= 29; i++) {
      const d = new Date(thirtyDaysAgo);
      d.setDate(d.getDate() + i);
      dateMap.set(d.toISOString().slice(0, 10), 0);
    }

    for (const issue of issues) {
      const day = issue.created_at.slice(0, 10);
      if (dateMap.has(day)) {
        dateMap.set(day, (dateMap.get(day) ?? 0) + 1);
      }
    }

    return Array.from(dateMap.entries()).map(([date, count]) => ({
      date,
      label: formatDate(date),
      count,
    }));
  }, [issues]);

  // ── My issues ─────────────────────────────────────────────────────────────
  const myIssues = useMemo<IssueRow[]>(() => {
    if (!currentUserId) return [];
    return issues
      .filter((i) => i.assignee_id === currentUserId && i.completed_at === null)
      .slice(0, 8);
  }, [issues, currentUserId]);

  // ── Recent activity ───────────────────────────────────────────────────────
  const recentActivities = useMemo<ActivityRow[]>(() => {
    return [...activities]
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
      .slice(0, 10);
  }, [activities]);

  // ── Member workload ────────────────────────────────────────────────────────
  const memberWorkloadData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const issue of issues) {
      if (issue.assignee_id && issue.completed_at === null) {
        counts.set(issue.assignee_id, (counts.get(issue.assignee_id) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([userId, count]) => ({
        userId,
        // Show truncated user ID as label since we don't have profiles here
        label: userId.slice(0, 8) + "…",
        count,
      }));
  }, [issues]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">{workspaceSlug}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              title="Total Issues"
              value={totalIssues}
              icon={<BarChartIcon className="h-6 w-6" />}
            />
            <StatCard
              title="Completed"
              value={completedIssues}
              icon={<CheckCircle2Icon className="h-6 w-6" />}
              description={
                totalIssues > 0
                  ? `${Math.round((completedIssues / totalIssues) * 100)}% completion rate`
                  : undefined
              }
            />
            <StatCard
              title="Open Issues"
              value={openIssues}
              icon={<CircleIcon className="h-6 w-6" />}
            />
            <StatCard
              title="Members"
              value={memberCount}
              icon={<UsersIcon className="h-6 w-6" />}
            />
          </>
        )}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Status donut */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <CircleIcon className="h-4 w-4 text-muted-foreground" />
              Issues by Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <ChartSkeleton height={280} />
            ) : statusDonutData.length === 0 ? (
              <div className="flex h-70 items-center justify-center text-sm text-muted-foreground">
                No issues yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={statusDonutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={110}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {statusDonutData.map((entry) => {
                      const statusColorMap: Record<string, string> = {
                        Completed: chartColors.completed,
                        "In Progress": chartColors.inProgress,
                        Unstarted: chartColors.unstarted,
                      };
                      return (
                        <Cell
                          key={entry.name}
                          fill={
                            statusColorMap[entry.name] ?? chartColors.unstarted
                          }
                        />
                      );
                    })}
                  </Pie>
                  <Tooltip formatter={(value) => [value ?? 0, ""]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Issues by priority */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <BarChartIcon className="h-4 w-4 text-muted-foreground" />
              Issues by Priority
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <ChartSkeleton height={280} />
            ) : priorityData.length === 0 ? (
              <div className="flex h-70 items-center justify-center text-sm text-muted-foreground">
                No issues yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={priorityData}
                  layout="vertical"
                  margin={{ left: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={80}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip />
                  <Bar dataKey="value" name="Issues" radius={[0, 4, 4, 0]}>
                    {priorityData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Issues created over time */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <ClockIcon className="h-4 w-4 text-muted-foreground" />
            Issues Created (Last 30 Days)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <ChartSkeleton height={220} />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={createdOverTimeData} margin={{ left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  interval={4}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11 }}
                  width={32}
                />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.date ?? ""
                  }
                />
                <Bar
                  dataKey="count"
                  name="Issues created"
                  fill={chartColors.primary}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Bottom row: My Issues + Activity feed + Member workload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* My issues */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <UserCircleIcon className="h-4 w-4 text-muted-foreground" />
              My Open Issues
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col gap-2 p-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-md" />
                ))}
              </div>
            ) : myIssues.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                No open issues assigned to you.
              </p>
            ) : (
              <ScrollArea className="h-70">
                <ul className="divide-y divide-border">
                  {myIssues.map((issue) => (
                    <li
                      key={issue.id}
                      className="flex flex-col gap-1 px-4 py-3"
                    >
                      <span className="line-clamp-1 text-sm font-medium">
                        {issue.title}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className="text-xs"
                          style={{
                            color:
                              chartColors[issue.priority as keyof ChartColors],
                          }}
                        >
                          {PRIORITY_CONFIG[issue.priority].label}
                        </Badge>
                        {issue.due_date && (
                          <span className="text-xs text-muted-foreground">
                            Due {formatDate(issue.due_date)}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <ActivityIcon className="h-4 w-4 text-muted-foreground" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col gap-2 p-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-md" />
                ))}
              </div>
            ) : recentActivities.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                No activity yet.
              </p>
            ) : (
              <ScrollArea className="h-70">
                <ul className="divide-y divide-border">
                  {recentActivities.map((activity) => (
                    <li
                      key={activity.id}
                      className="flex flex-col gap-0.5 px-4 py-3"
                    >
                      <span className="text-sm">
                        <span className="font-medium capitalize">
                          {activity.verb}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          {activity.object_type}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatRelativeTime(activity.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Member workload */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <UsersIcon className="h-4 w-4 text-muted-foreground" />
              Member Workload
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col gap-2 p-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-md" />
                ))}
              </div>
            ) : memberWorkloadData.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                No assigned open issues.
              </p>
            ) : (
              <div className="h-70 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={memberWorkloadData}
                    layout="vertical"
                    margin={{ left: 0, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={72}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(value) => [value ?? 0, "Open Issues"]}
                      labelFormatter={(label) => `User: ${label}`}
                    />
                    <Bar
                      dataKey="count"
                      name="Open Issues"
                      fill={chartColors.secondary}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
