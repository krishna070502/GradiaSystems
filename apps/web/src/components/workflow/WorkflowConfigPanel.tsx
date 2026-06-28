"use client"

import { Trash2, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useWorkflowBuilder } from "@/stores/workflowBuilderStore"
import { useRoles, useUsers } from "@/hooks/useDirectory"
import { TRIGGER_ENTITIES } from "./types"
import type {
  ApprovalStepNodeData,
  ConditionNodeData,
  EndNodeData,
  NotificationNodeData,
  TriggerNodeData,
} from "./types"

export function WorkflowConfigPanel() {
  const { nodes, selectedNodeId, selectNode, updateNodeData, removeSelected } =
    useWorkflowBuilder()
  const { data: roles } = useRoles()
  const { data: users } = useUsers()

  const node = nodes.find((n) => n.id === selectedNodeId)
  if (!node) {
    return (
      <aside className="w-80 shrink-0 border-l bg-card p-4">
        <p className="text-sm text-muted-foreground">
          Select a node to configure it.
        </p>
      </aside>
    )
  }

  const update = (data: Record<string, unknown>) =>
    updateNodeData(node.id, data)

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l bg-card">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-sm font-semibold capitalize">
          {node.type} settings
        </h3>
        <Button variant="ghost" size="icon" onClick={() => selectNode(null)}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {node.type === "trigger" && (
          <div className="space-y-2">
            <Label>Trigger entity</Label>
            <Select
              value={(node.data as TriggerNodeData).triggerEntity}
              onValueChange={(v) => update({ triggerEntity: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRIGGER_ENTITIES.map((e) => (
                  <SelectItem key={e} value={e}>
                    {e}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {node.type === "approval" && (
          <>
            <Field label="Step name">
              <Input
                value={(node.data as ApprovalStepNodeData).stepName}
                onChange={(e) =>
                  update({ stepName: e.target.value, label: e.target.value })
                }
              />
            </Field>
            <Field label="Assignee type">
              <Select
                value={(node.data as ApprovalStepNodeData).assigneeType}
                onValueChange={(v) => update({ assigneeType: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="role">Role</SelectItem>
                  <SelectItem value="user">Specific User</SelectItem>
                  <SelectItem value="department">Department</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            {(node.data as ApprovalStepNodeData).assigneeType === "role" && (
              <Field label="Role">
                <Select
                  value={(node.data as ApprovalStepNodeData).assigneeRole ?? ""}
                  onValueChange={(v) => update({ assigneeRole: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pick a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {(roles ?? []).map((r) => (
                      <SelectItem key={r.id} value={r.name}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            {(node.data as ApprovalStepNodeData).assigneeType === "user" && (
              <Field label="User">
                <Select
                  value={(node.data as ApprovalStepNodeData).assigneeId ?? ""}
                  onValueChange={(v) => update({ assigneeId: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pick a user" />
                  </SelectTrigger>
                  <SelectContent>
                    {(users ?? []).map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.first_name} {u.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            <Field label="Due in (days)">
              <Input
                type="number"
                min={0}
                value={(node.data as ApprovalStepNodeData).dueInDays ?? ""}
                onChange={(e) =>
                  update({
                    dueInDays: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
              />
            </Field>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input"
                checked={(node.data as ApprovalStepNodeData).requiresAll}
                onChange={(e) => update({ requiresAll: e.target.checked })}
              />
              Require all approvers
            </label>
          </>
        )}

        {node.type === "condition" && (
          <>
            <Field label="Condition expression">
              <Input
                className="font-mono text-sm"
                value={(node.data as ConditionNodeData).expression}
                onChange={(e) => update({ expression: e.target.value })}
              />
            </Field>
            <Field label="True path label">
              <Input
                value={(node.data as ConditionNodeData).trueLabel}
                onChange={(e) => update({ trueLabel: e.target.value })}
              />
            </Field>
            <Field label="False path label">
              <Input
                value={(node.data as ConditionNodeData).falseLabel}
                onChange={(e) => update({ falseLabel: e.target.value })}
              />
            </Field>
          </>
        )}

        {node.type === "notification" && (
          <>
            <Field label="Channel">
              <Select
                value={(node.data as NotificationNodeData).channel}
                onValueChange={(v) => update({ channel: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Email">Email</SelectItem>
                  <SelectItem value="SMS">SMS</SelectItem>
                  <SelectItem value="WhatsApp">WhatsApp</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Recipients">
              <Input
                placeholder="user ids or emails, comma separated"
                value={(node.data as NotificationNodeData).recipients}
                onChange={(e) => update({ recipients: e.target.value })}
              />
            </Field>
            <Field label="Message template">
              <Textarea
                rows={4}
                value={(node.data as NotificationNodeData).template}
                onChange={(e) => update({ template: e.target.value })}
              />
            </Field>
          </>
        )}

        {node.type === "end" && (
          <Field label="Outcome">
            <Select
              value={(node.data as EndNodeData).outcome}
              onValueChange={(v) => update({ outcome: v, label: `End — ${v}` })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Approved">Approved</SelectItem>
                <SelectItem value="Rejected">Rejected</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>

      <div className="border-t p-4">
        <Button
          variant="destructive"
          size="sm"
          className="w-full"
          onClick={removeSelected}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Delete node
        </Button>
      </div>
    </aside>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  )
}
