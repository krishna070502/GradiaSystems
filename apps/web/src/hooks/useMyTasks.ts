"use client"

import { useQuery } from "@tanstack/react-query"

import { api } from "@/lib/api"
import type { ApiSuccess, ApprovalTask } from "@/lib/types"

export function useMyTasks() {
  return useQuery({
    queryKey: ["my-tasks"],
    queryFn: async () => {
      const res = await api.get<ApiSuccess<ApprovalTask[]>>(
        "/workflows/tasks/mine"
      )
      return res.data.data
    },
  })
}
