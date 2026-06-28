"use client"

import { useParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"

import { WorkflowBuilder } from "@/components/workflow/WorkflowBuilder"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import type { ApiSuccess, WorkflowDefinition } from "@/lib/types"

export default function EditWorkflowPage() {
  const params = useParams<{ id: string }>()
  const id = params.id

  const { data, isLoading } = useQuery({
    queryKey: ["definition", id],
    queryFn: async () =>
      (
        await api.get<ApiSuccess<WorkflowDefinition>>(
          `/workflows/definitions/${id}`
        )
      ).data.data,
    enabled: !!id,
  })

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[60vh] w-full" />
      </div>
    )
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">
        Edit Workflow
      </h1>
      <WorkflowBuilder definition={data} />
    </div>
  )
}
