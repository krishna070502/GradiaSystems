"use client"

import { useParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"

import { PageHeader } from "@/components/shared/PageHeader"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { WorkflowInstanceViewer } from "@/components/workflow/WorkflowInstanceViewer"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type { ApiSuccess, WorkflowInstance } from "@/lib/types"

export default function InstanceDetailPage() {
  const params = useParams<{ id: string }>()
  const id = params.id

  const { data, isLoading } = useQuery({
    queryKey: ["instance", id],
    queryFn: async () =>
      (
        await api.get<ApiSuccess<WorkflowInstance>>(
          `/workflows/instances/${id}`
        )
      ).data.data,
    enabled: !!id,
  })

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[480px] w-full" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={`${data.entity_type} · ${data.entity_id}`}
        description={`Workflow instance ${data.id.slice(0, 8)}`}
        action={<StatusBadge status={data.status} />}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Flow</CardTitle>
          </CardHeader>
          <CardContent>
            <WorkflowInstanceViewer instance={data} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Step history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data.tasks ?? [])
              .slice()
              .sort((a, b) => a.step_index - b.step_index)
              .map((task) => (
                <div key={task.id} className="rounded-md border p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{task.step_name}</p>
                    <StatusBadge status={task.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {task.assignee_role
                      ? `Role: ${task.assignee_role}`
                      : "Direct assignment"}
                  </p>
                  {task.decided_at && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Decided {formatDate(task.decided_at)}
                    </p>
                  )}
                  {task.comment && (
                    <p className="mt-2 rounded bg-muted px-2 py-1 text-xs italic">
                      “{task.comment}”
                    </p>
                  )}
                </div>
              ))}
            {(data.tasks ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">No tasks recorded.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
