"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Play, Plus } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/PageHeader"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { formatDay } from "@/lib/format"
import type { Paginated, WorkflowDefinition, WorkflowInstance } from "@/lib/types"

export default function InstancesPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [definitionId, setDefinitionId] = useState("")
  const [entityId, setEntityId] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["instances"],
    queryFn: async () =>
      (await api.get<Paginated<WorkflowInstance>>("/workflows/instances")).data,
  })

  const { data: defsData } = useQuery({
    queryKey: ["definitions", "active"],
    queryFn: async () =>
      (await api.get<Paginated<WorkflowDefinition>>("/workflows/definitions"))
        .data.data,
  })

  const selectedDef = (defsData ?? []).find((d) => d.id === definitionId)

  const trigger = useMutation({
    mutationFn: async () => {
      if (!selectedDef) throw new Error("Pick a workflow")
      return api.post("/workflows/instances", {
        definition_id: selectedDef.id,
        entity_type: selectedDef.trigger_entity,
        entity_id: entityId,
      })
    },
    onSuccess: () => {
      toast.success("Workflow triggered")
      setOpen(false)
      setEntityId("")
      qc.invalidateQueries({ queryKey: ["instances"] })
      qc.invalidateQueries({ queryKey: ["my-tasks"] })
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  })

  return (
    <div>
      <PageHeader
        title="Workflow Instances"
        description="Running and completed approval workflows"
        action={
          <Button onClick={() => setOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Trigger workflow
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Entity</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Step</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.data ?? []).map((inst) => (
                  <TableRow key={inst.id}>
                    <TableCell className="font-medium">
                      {inst.entity_type}
                    </TableCell>
                    <TableCell>{inst.entity_id}</TableCell>
                    <TableCell>
                      <StatusBadge status={inst.status} />
                    </TableCell>
                    <TableCell>#{inst.current_step_index + 1}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDay(inst.created_at)}
                    </TableCell>
                    <TableCell>
                      <Link href={`/workflows/instances/${inst.id}`}>
                        <Button variant="ghost" size="sm">
                          View
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
                {(data?.data ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                      No instances yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Trigger a workflow</DialogTitle>
            <DialogDescription>
              Start an approval workflow for a business entity.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Workflow</Label>
              <Select value={definitionId} onValueChange={(v) => setDefinitionId(v ?? "")}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a workflow" />
                </SelectTrigger>
                <SelectContent>
                  {(defsData ?? [])
                    .filter((d) => d.is_active)
                    .map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name} ({d.trigger_entity})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Entity reference</Label>
              <Input
                placeholder="e.g. INV-2026-0001"
                value={entityId}
                onChange={(e) => setEntityId(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => trigger.mutate()}
              disabled={!definitionId || !entityId || trigger.isPending}
            >
              <Play className="mr-2 h-4 w-4" />
              Trigger
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
