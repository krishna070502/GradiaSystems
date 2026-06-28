import type { Node, Edge } from "@xyflow/react"

export type WorkflowNodeType =
  | "trigger"
  | "approval"
  | "condition"
  | "notification"
  | "end"

export interface TriggerNodeData extends Record<string, unknown> {
  label: string
  triggerEntity: string
}

export interface ApprovalStepNodeData extends Record<string, unknown> {
  label: string
  stepName: string
  assigneeType: "user" | "role" | "department"
  assigneeId?: string
  assigneeRole?: string
  dueInDays?: number
  requiresAll: boolean
}

export interface ConditionNodeData extends Record<string, unknown> {
  label: string
  expression: string
  trueLabel: string
  falseLabel: string
}

export interface NotificationNodeData extends Record<string, unknown> {
  label: string
  channel: "Email" | "SMS" | "WhatsApp"
  recipients: string
  template: string
}

export interface EndNodeData extends Record<string, unknown> {
  label: string
  outcome: "Approved" | "Rejected" | "Cancelled"
}

export type WorkflowNodeData =
  | TriggerNodeData
  | ApprovalStepNodeData
  | ConditionNodeData
  | NotificationNodeData
  | EndNodeData

export type WorkflowNode = Node<WorkflowNodeData>
export type WorkflowEdge = Edge

export interface ValidationResult {
  valid: boolean
  errors: string[]
  warnings: string[]
}

export const NODE_DEFAULTS: Record<WorkflowNodeType, WorkflowNodeData> = {
  trigger: { label: "Workflow Start", triggerEntity: "Invoice" },
  approval: {
    label: "Approval Step",
    stepName: "Approval Step",
    assigneeType: "role",
    assigneeRole: "MANAGER",
    requiresAll: false,
  },
  condition: {
    label: "Condition",
    expression: "amount > 10000",
    trueLabel: "Yes",
    falseLabel: "No",
  },
  notification: {
    label: "Notification",
    channel: "Email",
    recipients: "",
    template: "Your request has an update.",
  },
  end: { label: "Workflow End", outcome: "Approved" },
}

export const TRIGGER_ENTITIES = [
  "Invoice",
  "PurchaseOrder",
  "GoodsReceipt",
  "Expense",
  "LeaveRequest",
]
