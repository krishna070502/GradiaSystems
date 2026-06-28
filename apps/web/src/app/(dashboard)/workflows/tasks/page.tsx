"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Check, Clock, Eye, X } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/PageHeader"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { api, apiErrorMessage } from "@/lib/api"
import { fromNow, isOverdue } from "@/lib/format"
import { useMyTasks } from "@/hooks/useMyTasks"
import type { ApprovalTask } from "@/lib/types"

export default function TasksPage() {
  const qc = useQueryClient()
  const { data: tasks, isLoading } = useMyTasks()
  const [active, setActive] = useState<ApprovalTask | null>(null)
  const [decision, setDecision] = useState<"approve" | "reject">("approve")
  const [comment, setComment] = useState("")

  const mutate = useMutation({
    mutationFn: async () => {
      if (!active) return
      const url = `/workflows/tasks/${active.id}/${decision}`
      return api.post(url, { comment })
    },
    onSuccess: () => {
      toast.success(decision === "approve" ? "Approved" : "Rejected")
      setActive(null)
      setComment("")
      qc.invalidateQueries({ queryKey: ["my-tasks"] })
      qc.invalidateQueries({ queryKey: ["instances"] })
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  })

  function openDecision(task: ApprovalTask, d: "approve" | "reject") {
    setActive(task)
    setDecision(d)
    setComment("")
  }

  return (
    <div>
      <PageHeader
        title="My Tasks"
        description="Approval tasks waiting on you"
      />

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (tasks ?? []).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Check className="h-8 w-8 text-emerald-500" />
            <p className="text-sm text-muted-foreground">
              You&apos;re all caught up. No pending approvals.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {(tasks ?? []).map((task) => {
            const overdue = isOverdue(task.due_at)
            return (
              <Card key={task.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{task.step_name}</p>
                      {task.assignee_role && (
                        <Badge variant="outline">{task.assignee_role}</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Created {fromNow(task.created_at)}
                      {task.due_at && (
                        <span
                          className={
                            overdue ? "ml-2 font-medium text-red-600" : "ml-2"
                          }
                        >
                          <Clock className="mr-1 inline h-3 w-3" />
                          Due {fromNow(task.due_at)}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={`/workflows/instances/${task.instance_id}`}>
                      <Button variant="ghost" size="icon" title="View workflow">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600"
                      onClick={() => openDecision(task, "reject")}
                    >
                      <X className="mr-1 h-4 w-4" />
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => openDecision(task, "approve")}
                    >
                      <Check className="mr-1 h-4 w-4" />
                      Approve
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decision === "approve" ? "Approve task" : "Reject task"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {decision === "approve"
                ? "Add an optional comment."
                : "A comment is required when rejecting."}
            </p>
            <Textarea
              rows={4}
              placeholder="Comment…"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActive(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => mutate.mutate()}
              disabled={
                mutate.isPending ||
                (decision === "reject" && comment.trim().length === 0)
              }
              className={
                decision === "approve"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : ""
              }
              variant={decision === "reject" ? "destructive" : "default"}
            >
              Confirm {decision}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
