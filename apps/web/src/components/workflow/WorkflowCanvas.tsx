"use client"

import { useCallback, useRef } from "react"
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"

import { useWorkflowBuilder } from "@/stores/workflowBuilderStore"
import { TriggerNode } from "./nodes/TriggerNode"
import { ApprovalStepNode } from "./nodes/ApprovalStepNode"
import { ConditionNode } from "./nodes/ConditionNode"
import { NotificationNode } from "./nodes/NotificationNode"
import { EndNode } from "./nodes/EndNode"
import { CustomEdge } from "./edges/CustomEdge"
import type { WorkflowNodeType } from "./types"

const nodeTypes = {
  trigger: TriggerNode,
  approval: ApprovalStepNode,
  condition: ConditionNode,
  notification: NotificationNode,
  end: EndNode,
}

const edgeTypes = { custom: CustomEdge }

const defaultEdgeOptions = {
  type: "custom",
  animated: true,
  markerEnd: { type: MarkerType.ArrowClosed },
}

const MINIMAP_COLORS: Record<string, string> = {
  trigger: "#10b981",
  approval: "#3b82f6",
  condition: "#f97316",
  notification: "#a855f7",
  end: "#ef4444",
}

function CanvasInner() {
  const wrapper = useRef<HTMLDivElement>(null)
  const { screenToFlowPosition } = useReactFlow()
  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    addNode,
    selectNode,
  } = useWorkflowBuilder()

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      const type = event.dataTransfer.getData(
        "application/gradia-node"
      ) as WorkflowNodeType
      if (!type) return
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })
      addNode(type, position)
    },
    [screenToFlowPosition, addNode]
  )

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
  }, [])

  return (
    <div className="h-full w-full" ref={wrapper}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onNodeClick={(_, node: Node) => selectNode(node.id)}
        onPaneClick={() => selectNode(null)}
        deleteKeyCode={["Delete", "Backspace"]}
        multiSelectionKeyCode={["Shift"]}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
        <Controls />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => MINIMAP_COLORS[n.type ?? ""] ?? "#94a3b8"}
        />
      </ReactFlow>
    </div>
  )
}

export function WorkflowCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  )
}
