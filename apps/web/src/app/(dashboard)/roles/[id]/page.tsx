"use client"

import { useParams } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api, apiErrorMessage } from "@/lib/api"
import { useAuthStore } from "@/stores/authStore"
import type { ApiSuccess, Role } from "@/lib/types"

const RESOURCES = [
  "user",
  "tenant",
  "role",
  "audit_log",
  "workflow_definition",
  "workflow_instance",
  "approval_task",
  "file",
  "document_number",
]
const ACTIONS = ["create", "read", "update", "delete", "manage"]

export default function RoleDetailPage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const qc = useQueryClient()
  const canEdit = useAuthStore((s) => s.hasPermission("update", "role"))

  const { data: role, isLoading } = useQuery({
    queryKey: ["role", id],
    queryFn: async () =>
      (await api.get<ApiSuccess<Role>>(`/roles/${id}`)).data.data,
    enabled: !!id,
  })

  const toggle = useMutation({
    mutationFn: async (vars: {
      resource: string
      action: string
      enabled: boolean
    }) => {
      const body = { resource: vars.resource, action: vars.action }
      if (vars.enabled) {
        return api.delete(`/roles/${id}/permissions`, { data: body })
      }
      return api.post(`/roles/${id}/permissions`, body)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["role", id] })
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  })

  if (isLoading || !role) {
    return <Skeleton className="h-96 w-full" />
  }

  const has = (resource: string, action: string) =>
    (role.permissions ?? []).some(
      (p) => p.resource === resource && p.action === action
    )

  return (
    <div>
      <PageHeader
        title={role.name}
        description={role.description ?? "Permission matrix"}
        action={
          <Badge variant={role.is_system ? "secondary" : "outline"}>
            {role.is_system ? "System role" : "Custom role"}
          </Badge>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Permissions</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="py-2 pr-4 font-medium">Resource</th>
                {ACTIONS.map((a) => (
                  <th key={a} className="px-2 py-2 text-center font-medium capitalize">
                    {a}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RESOURCES.map((resource) => (
                <tr key={resource} className="border-b last:border-0">
                  <td className="py-2 pr-4 font-mono text-xs">{resource}</td>
                  {ACTIONS.map((action) => {
                    const enabled = has(resource, action)
                    return (
                      <td key={action} className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-input accent-primary disabled:opacity-50"
                          checked={enabled}
                          disabled={!canEdit || role.is_system || toggle.isPending}
                          onChange={() =>
                            toggle.mutate({ resource, action, enabled })
                          }
                        />
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {role.is_system && (
            <p className="mt-4 text-xs text-muted-foreground">
              System role permissions are managed by the platform and are
              read-only.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
