"use client"

import { useParams } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/PageHeader"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { api, apiErrorMessage } from "@/lib/api"
import { formatDate, initials } from "@/lib/format"
import { useRoles } from "@/hooks/useDirectory"
import { useAuthStore } from "@/stores/authStore"
import type { ApiSuccess, User } from "@/lib/types"
import { useState } from "react"

export default function UserDetailPage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const qc = useQueryClient()
  const canManage = useAuthStore((s) => s.hasPermission("update", "user"))
  const { data: roles } = useRoles()
  const [roleId, setRoleId] = useState("")

  const { data: user, isLoading } = useQuery({
    queryKey: ["user", id],
    queryFn: async () =>
      (await api.get<ApiSuccess<User>>(`/users/${id}`)).data.data,
    enabled: !!id,
  })

  const assign = useMutation({
    mutationFn: async (rid: string) =>
      api.post(`/users/${id}/roles`, { role_id: rid }),
    onSuccess: () => {
      toast.success("Role assigned")
      qc.invalidateQueries({ queryKey: ["user", id] })
      setRoleId("")
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  })

  const remove = useMutation({
    mutationFn: async (rid: string) => api.delete(`/users/${id}/roles/${rid}`),
    onSuccess: () => {
      toast.success("Role removed")
      qc.invalidateQueries({ queryKey: ["user", id] })
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  })

  if (isLoading || !user) {
    return <Skeleton className="h-64 w-full" />
  }

  const availableRoles = (roles ?? []).filter(
    (r) => !user.roles.some((ur) => ur.id === r.id)
  )

  return (
    <div>
      <PageHeader title={`${user.first_name} ${user.last_name}`} description={user.email} />

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-8">
            <Avatar className="h-20 w-20">
              <AvatarFallback className="text-xl">
                {initials(user.first_name, user.last_name)}
              </AvatarFallback>
            </Avatar>
            <div className="text-center">
              <p className="font-semibold">
                {user.first_name} {user.last_name}
              </p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
            <Badge variant={user.is_active ? "default" : "secondary"}>
              {user.is_active ? "Active" : "Inactive"}
            </Badge>
            <p className="text-xs text-muted-foreground">
              Joined {formatDate(user.created_at)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Roles</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {user.roles.length === 0 && (
                <p className="text-sm text-muted-foreground">No roles assigned.</p>
              )}
              {user.roles.map((r) => (
                <Badge key={r.id} variant="secondary" className="gap-1 py-1">
                  {r.name}
                  {canManage && (
                    <button
                      onClick={() => remove.mutate(r.id)}
                      className="ml-1 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </Badge>
              ))}
            </div>

            {canManage && availableRoles.length > 0 && (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Select value={roleId} onValueChange={(v) => setRoleId(v ?? "")}>
                    <SelectTrigger>
                      <SelectValue placeholder="Add a role" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableRoles.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={() => roleId && assign.mutate(roleId)}
                  disabled={!roleId || assign.isPending}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  Assign
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
