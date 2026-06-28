"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Hash, Plus, Sparkles } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/PageHeader"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import type { ApiSuccess, DocumentSeries } from "@/lib/types"

export default function DocumentNumbersPage() {
  const qc = useQueryClient()
  const canCreate = useAuthStore((s) => s.hasPermission("create", "document_number"))
  const canNext = useAuthStore((s) => s.hasPermission("update", "document_number"))
  const [open, setOpen] = useState(false)
  const [prefix, setPrefix] = useState("")
  const [pattern, setPattern] = useState("{PREFIX}-{YEAR}-{NUM:04d}")

  const { data, isLoading } = useQuery({
    queryKey: ["doc-numbers"],
    queryFn: async () =>
      (await api.get<ApiSuccess<DocumentSeries[]>>("/document-numbers/")).data
        .data,
  })

  const create = useMutation({
    mutationFn: async () =>
      api.post("/document-numbers", { prefix, format_pattern: pattern }),
    onSuccess: () => {
      toast.success("Series created")
      setOpen(false)
      setPrefix("")
      qc.invalidateQueries({ queryKey: ["doc-numbers"] })
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  })

  const next = useMutation({
    mutationFn: async (p: string) =>
      api.post<ApiSuccess<{ formatted: string }>>(`/document-numbers/${p}/next`),
    onSuccess: (res) => {
      toast.success(`Issued: ${res.data.data.formatted}`)
      qc.invalidateQueries({ queryKey: ["doc-numbers"] })
    },
    onError: (e) => toast.error(apiErrorMessage(e)),
  })

  return (
    <div>
      <PageHeader
        title="Document Numbers"
        description="Atomic sequential numbering series (INV, PO, GRN…)"
        action={
          canCreate ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New series
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Prefix</TableHead>
                  <TableHead>Pattern</TableHead>
                  <TableHead>Last number</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data ?? []).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Badge variant="outline" className="gap-1">
                        <Hash className="h-3 w-3" />
                        {s.prefix}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {s.format_pattern}
                    </TableCell>
                    <TableCell>{s.last_number}</TableCell>
                    <TableCell className="text-right">
                      {canNext && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => next.mutate(s.prefix)}
                          disabled={next.isPending}
                        >
                          <Sparkles className="mr-1 h-4 w-4" />
                          Issue next
                        </Button>
                      )}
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
            <DialogTitle>Create numbering series</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Prefix</Label>
              <Input
                placeholder="INV"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
              />
            </div>
            <div className="space-y-2">
              <Label>Format pattern</Label>
              <Input
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Tokens: {"{PREFIX}"}, {"{YEAR}"}, {"{YY}"}, {"{MONTH}"},
                {" "}{"{NUM:04d}"}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => create.mutate()}
              disabled={!prefix || create.isPending}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
