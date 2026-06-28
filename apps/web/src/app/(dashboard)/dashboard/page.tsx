"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  Users as UsersIcon,
  Workflow,
  Inbox,
  FolderOpen,
  CheckCircle2,
  XCircle,
} from "lucide-react"
import { format, subDays } from "date-fns"

import { PageHeader } from "@/components/shared/PageHeader"
import { StatusBadge } from "@/components/shared/StatusBadge"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"
import { fromNow } from "@/lib/format"
import { useMyTasks } from "@/hooks/useMyTasks"
import type {
  ApiSuccess,
  AuditLog,
  Paginated,
  WorkflowInstance,
} from "@/lib/types"

function KpiCard({
  title,
  value,
  hint,
  icon: Icon,
  accent,
}: {
  title: string
  value: string | number
  hint?: string
  icon: React.ElementType
  accent?: string
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className={`h-4 w-4 ${accent ?? "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent>
        <div className={`text-3xl font-bold ${accent ?? ""}`}>{value}</div>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const usersQuery = useQuery({
    queryKey: ["dash-users"],
    queryFn: async () =>
      (await api.get<Paginated<unknown>>("/users/?limit=1")).data,
  })
  const filesQuery = useQuery({
    queryKey: ["dash-files"],
    queryFn: async () =>
      (await api.get<Paginated<unknown>>("/files/?limit=1")).data,
  })
  const instancesQuery = useQuery({
    queryKey: ["dash-instances"],
    queryFn: async () =>
      (
        await api.get<Paginated<WorkflowInstance>>(
          "/workflows/instances?limit=100"
        )
      ).data,
  })
  const auditQuery = useQuery({
    queryKey: ["dash-audit"],
    queryFn: async () =>
      (await api.get<Paginated<AuditLog>>("/audit/?limit=10")).data,
  })
  const { data: tasks } = useMyTasks()

  const instances = instancesQuery.data?.data ?? []
  const activeInstances = instances.filter(
    (i) => i.status === "IN_PROGRESS" || i.status === "PENDING"
  ).length
  const taskCount = tasks?.length ?? 0

  // Area chart: instances created over the last 30 days
  const areaData = Array.from({ length: 30 }).map((_, idx) => {
    const day = subDays(new Date(), 29 - idx)
    const key = format(day, "yyyy-MM-dd")
    const count = instances.filter(
      (i) => i.created_at.slice(0, 10) === key
    ).length
    return { date: format(day, "MMM d"), instances: count }
  })

  // Bar chart: approvals by outcome over the last 7 days
  const barData = Array.from({ length: 7 }).map((_, idx) => {
    const day = subDays(new Date(), 6 - idx)
    const key = format(day, "yyyy-MM-dd")
    const sameDay = (d?: string | null) => d?.slice(0, 10) === key
    return {
      date: format(day, "EEE"),
      approved: instances.filter(
        (i) => i.status === "APPROVED" && sameDay(i.completed_at ?? i.created_at)
      ).length,
      rejected: instances.filter(
        (i) => i.status === "REJECTED" && sameDay(i.completed_at ?? i.created_at)
      ).length,
    }
  })

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Operational overview of your workspace"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Total Users"
          value={usersQuery.data?.total ?? "—"}
          hint="Active members in your tenant"
          icon={UsersIcon}
        />
        <KpiCard
          title="Active Workflows"
          value={activeInstances}
          hint={`${instances.length} total instances`}
          icon={Workflow}
        />
        <KpiCard
          title="Pending Approvals"
          value={taskCount}
          hint="Assigned to you"
          icon={Inbox}
          accent={taskCount > 0 ? "text-amber-600" : undefined}
        />
        <KpiCard
          title="Files Uploaded"
          value={filesQuery.data?.total ?? "—"}
          hint="Across your tenant"
          icon={FolderOpen}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Workflow instances (30 days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={areaData}>
                <defs>
                  <linearGradient id="fillInstances" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11 }}
                  interval={4}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="instances"
                  stroke="#3b82f6"
                  fill="url(#fillInstances)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Approvals by outcome (7 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
                <Tooltip />
                <Bar dataKey="approved" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="rejected" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(auditQuery.data?.data ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">No recent activity.</p>
            )}
            {(auditQuery.data?.data ?? []).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-2">
                  {log.action === "DELETE" ? (
                    <XCircle className="h-4 w-4 text-red-500" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  )}
                  <span className="font-medium">{log.action}</span>
                  <span className="text-muted-foreground">{log.entity_name}</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {fromNow(log.created_at)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">My pending tasks</CardTitle>
            <Link href="/workflows/tasks">
              <Button variant="ghost" size="sm">
                View all
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {taskCount === 0 && (
              <p className="text-sm text-muted-foreground">
                You&apos;re all caught up 🎉
              </p>
            )}
            {(tasks ?? []).slice(0, 5).map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium">{task.step_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {task.assignee_role
                      ? `Role: ${task.assignee_role}`
                      : "Direct assignment"}
                  </p>
                </div>
                <StatusBadge status={task.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
