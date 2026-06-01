// ─── DashboardChartsSection ───────────────────────────────────────────────────
// All Recharts chart rendering for the dashboard — isolated into a separate
// module so it can be lazy-loaded, keeping the stat cards responsive while
// the ~150 KB Recharts bundle downloads in the background.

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
import { CircleIcon, BarChartIcon, ClockIcon, UsersIcon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// ─── Types (mirror what dashboard computes) ───────────────────────────────────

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

interface StatusDonutEntry {
  name: string;
  value: number;
}

interface PriorityBarEntry {
  name: string;
  value: number;
  fill: string;
}

interface TimeSeriesEntry {
  date: string;
  label: string;
  count: number;
}

interface WorkloadEntry {
  userId: string;
  label: string;
  count: number;
}

export interface DashboardChartsProps {
  statusDonutData: StatusDonutEntry[];
  priorityData: PriorityBarEntry[];
  createdOverTimeData: TimeSeriesEntry[];
  memberWorkloadData: WorkloadEntry[];
  chartColors: ChartColors;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function DashboardChartsSection({
  statusDonutData,
  priorityData,
  createdOverTimeData,
  memberWorkloadData,
  chartColors,
}: DashboardChartsProps) {
  return (
    <>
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
            {statusDonutData.length === 0 ? (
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
            {priorityData.length === 0 ? (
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
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={createdOverTimeData} margin={{ left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11 }}
                interval={4}
                tickLine={false}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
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
        </CardContent>
      </Card>

      {/* Member workload chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <UsersIcon className="h-4 w-4 text-muted-foreground" />
            Member Workload
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {memberWorkloadData.length === 0 ? (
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
    </>
  );
}
