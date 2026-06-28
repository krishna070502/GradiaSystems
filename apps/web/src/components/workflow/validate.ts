import type {
  ApprovalStepNodeData,
  ValidationResult,
  WorkflowEdge,
  WorkflowNode,
} from "./types"
import type { WorkflowStep as ApiWorkflowStep } from "@/lib/types"

export function validateWorkflow(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  const triggers = nodes.filter((n) => n.type === "trigger")
  const ends = nodes.filter((n) => n.type === "end")
  const approvals = nodes.filter((n) => n.type === "approval")

  if (triggers.length === 0) errors.push("Workflow must have a Start trigger.")
  if (triggers.length > 1) errors.push("Only one Start trigger is allowed.")
  if (ends.length === 0) errors.push("Workflow must have at least one End node.")
  if (approvals.length === 0)
    warnings.push("Workflow has no approval steps — nothing to approve.")

  // Connectivity: every node (except a lone trigger) must touch an edge.
  const touched = new Set<string>()
  edges.forEach((e) => {
    touched.add(e.source)
    touched.add(e.target)
  })
  nodes.forEach((n) => {
    if (nodes.length > 1 && !touched.has(n.id)) {
      errors.push(`Node "${nodeLabel(n)}" is not connected.`)
    }
  })

  // Trigger has no incoming; End has no outgoing.
  edges.forEach((e) => {
    const target = nodes.find((n) => n.id === e.target)
    const source = nodes.find((n) => n.id === e.source)
    if (target?.type === "trigger")
      errors.push("Trigger node cannot have incoming connections.")
    if (source?.type === "end")
      errors.push("End node cannot have outgoing connections.")
  })

  return { valid: errors.length === 0, errors, warnings }
}

function nodeLabel(n: WorkflowNode): string {
  const data = n.data as { label?: string; stepName?: string }
  return data.stepName ?? data.label ?? n.id
}

/**
 * Walk the graph from the trigger, collecting approval nodes in execution
 * order to build the ordered `steps` array the backend executes.
 */
export function extractSteps(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): ApiWorkflowStep[] {
  const trigger = nodes.find((n) => n.type === "trigger")
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const adjacency = new Map<string, string[]>()
  edges.forEach((e) => {
    adjacency.set(e.source, [...(adjacency.get(e.source) ?? []), e.target])
  })

  const ordered: WorkflowNode[] = []
  const visited = new Set<string>()
  const queue: string[] = trigger ? [trigger.id] : nodes.map((n) => n.id)

  while (queue.length > 0) {
    const id = queue.shift()!
    if (visited.has(id)) continue
    visited.add(id)
    const node = byId.get(id)
    if (node?.type === "approval") ordered.push(node)
    for (const next of adjacency.get(id) ?? []) {
      if (!visited.has(next)) queue.push(next)
    }
  }

  return ordered.map((node, index) => {
    const data = node.data as ApprovalStepNodeData
    return {
      step_index: index,
      name: data.stepName || `Step ${index + 1}`,
      node_id: node.id,
      assignee_type: data.assigneeType,
      assignee_id: data.assigneeId ?? null,
      assignee_role: data.assigneeRole ?? null,
      due_in_days: data.dueInDays ?? null,
      requires_all: data.requiresAll ?? false,
    }
  })
}
