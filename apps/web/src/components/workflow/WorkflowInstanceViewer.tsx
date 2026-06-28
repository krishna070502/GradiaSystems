"use client"

import { useMemo } from "react"
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"

import type { WorkflowInstance } from "@/lib/types"
import { ViewerNode, type ViewerNodeData } from "./ViewerNode"
import { formatDate } from "@/lib/format"

const nodeTypes = { viewer: ViewerNode }

export function WorkflowInstanceViewer({
  instance,
}: {
  instance: WorkflowInstance
}) {
  const { nodes, edges } = useMemo(() => {
    const snapshot = instance.definition_snapshot
    const flow = snapshot?.flow_json
    const steps = snapshot?.steps ?? []
    const tasks = instance.tasks ?? []

    const rawNodes = (flow?.nodes as Node[]) ?? []
    const rawEdges = (flow?.edges as Edge[]) ?? []

    // Map a flow node id -> its step_index (approval nodes only).
    const stepIndexByNodeId = new Map<string, number>()
    steps.forEach((s) => {
      if (s.node_id != null) stepIndexByNodeId.set(s.node_id, s.step_index)
    })

    const taskByStep = new Map(tasks.map((t) => [t.step_index, t]))

    const viewerNodes: Node<ViewerNodeData>[] = rawNodes.map((n) => {
      const type = n.type ?? "neutral"
      const data = n.data as Record<string, unknown>
      let state: ViewerNodeData["state"] = "neutral"
      let tooltip: string | undefined
      let subtitle: string | undefined =
        (data?.subtitle as string) ?? undefined

      if (type === "approval") {
        const stepIndex = stepIndexByNodeId.get(n.id)
        const task = stepIndex != null ? taskByStep.get(stepIndex) : undefined
        subtitle = (data?.assigneeRole as string) ?? "Approval"
        if (task) {
          if (task.status === "APPROVED") state = "approved"
          else if (task.status === "REJECTED") state = "rejected"
          else if (stepIndex === instance.current_step_index) state = "current"
          else state = "pending"
          if (task.decided_at) {
            tooltip = `${task.status} by ${task.decided_by ?? "—"} on ${formatDate(
              task.decided_at
            )}${task.comment ? ` — "${task.comment}"` : ""}`
          } else {
            tooltip = `Pending since ${formatDate(task.created_at)}`
          }
        } else {
          state = "pending"
        }
      } else if (type === "end") {
        if (instance.status === "APPROVED") state = "approved"
        else if (instance.status === "REJECTED") state = "rejected"
        subtitle = (data?.outcome as string) ?? "End"
      } else if (type === "trigger") {
        state = "approved"
        subtitle = `on ${(data?.triggerEntity as string) ?? instance.entity_type}`
      } else if (type === "condition") {
        subtitle = (data?.expression as string) ?? "Condition"
      } else if (type === "notification") {
        subtitle = (data?.channel as string) ?? "Notification"
      }

      return {
        id: n.id,
        type: "viewer",
        position: n.position,
        data: {
          title:
            (data?.stepName as string) ??
            (data?.label as string) ??
            String(type),
          subtitle,
          state,
          tooltip,
          hasTarget: type !== "trigger",
          hasSource: type !== "end",
        },
      }
    })

    const viewerEdges: Edge[] = rawEdges.map((e) => ({
      ...e,
      type: "default",
      animated: false,
      markerEnd: { type: MarkerType.ArrowClosed },
    }))

    return { nodes: viewerNodes, edges: viewerEdges }
  }, [instance])

  if (nodes.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border text-sm text-muted-foreground">
        No flow diagram saved for this workflow.
      </div>
    )
  }

  return (
    <div className="h-[480px] w-full overflow-hidden rounded-lg border bg-background">
      <ReactFlowProvider>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  )
}
