"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { Plus, Workflow } from "lucide-react"

import { PageHeader } from "@/components/shared/PageHeader"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import { formatDay } from "@/lib/format"
import type { Paginated, WorkflowDefinition } from "@/lib/types"

export default function DefinitionsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["definitions"],
    queryFn: async () =>
      (await api.get<Paginated<WorkflowDefinition>>("/workflows/definitions"))
        .data,
  })

  return (
    <div>
      <PageHeader
        title="Workflow Definitions"
        description="Design and manage approval workflows visually"
        action={
          <Link href="/workflows/definitions/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              New workflow
            </Button>
          </Link>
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
          ) : (data?.data ?? []).length === 0 ? (
            <div className="flex flex-col items-center gap-3 p-12 text-center">
              <Workflow className="h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No workflows yet. Create your first visual workflow.
              </p>
              <Link href="/workflows/definitions/new">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  New workflow
                </Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Steps</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.data ?? []).map((def) => (
                  <TableRow key={def.id} className="cursor-pointer">
                    <TableCell>
                      <Link
                        href={`/workflows/definitions/${def.id}`}
                        className="font-medium hover:underline"
                      >
                        {def.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{def.trigger_entity}</Badge>
                    </TableCell>
                    <TableCell>{def.steps?.length ?? 0}</TableCell>
                    <TableCell>v{def.version}</TableCell>
                    <TableCell>
                      <Badge variant={def.is_active ? "default" : "secondary"}>
                        {def.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDay(def.created_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
