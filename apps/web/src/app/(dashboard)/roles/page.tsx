"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/PageHeader"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { api, apiErrorMessage } from "@/lib/api"
import { useAuthStore } from "@/stores/authStore"
import type { Paginated, Role } from "@/lib/types"

export default function RolesPage() {
  const qc = useQueryClient()
  const canCreate = useAuthStore((s) => s.hasPermission("create", "role"))
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["roles-list"],
    queryFn: async () =>
      (await api.get<Paginated<Role>>("/roles/?limit=100")).data,
  })

  const create = useMutation({
    mutationFn: async () => api.post("/roles", { name, description }),
    onSuccess: () => {
      toast.success("Role created")
      setOpen(false)
      setName("")
      setDescription("")
      qc.invalidateQueries({ queryKey: ["roles-list"] })
      qc.invalidateQueries({ queryKey: ["roles", "all"] })
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  })

  return (
    <div>
      <PageHeader
        title="Roles"
        description="Roles and their Casbin permissions"
        action={
          canCreate ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New role
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.data ?? []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Link
                        href={`/roles/${r.id}`}
                        className="flex items-center gap-2 font-medium hover:underline"
                      >
                        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                        {r.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.description ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.is_system ? "secondary" : "outline"}>
                        {r.is_system ? "System" : "Custom"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create role</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => create.mutate()}
              disabled={name.length < 2 || create.isPending}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
