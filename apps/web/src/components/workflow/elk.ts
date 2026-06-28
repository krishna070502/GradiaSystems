import ELK from "elkjs/lib/elk.bundled.js"

import type { WorkflowNode, WorkflowEdge } from "./types"

const elk = new ELK()

const NODE_W = 220
const NODE_H = 90

export async function computeLayout(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): Promise<WorkflowNode[]> {
  if (nodes.length === 0) return nodes

  const graph = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "DOWN",
      "elk.layered.spacing.nodeNodeBetweenLayers": "80",
      "elk.spacing.nodeNode": "60",
    },
    children: nodes.map((n) => ({
      id: n.id,
      width: NODE_W,
      height: NODE_H,
    })),
    edges: edges.map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
    })),
  }

  const layout = await elk.layout(graph)
  const positions = new Map(
    (layout.children ?? []).map((c) => [c.id, { x: c.x ?? 0, y: c.y ?? 0 }])
  )

  return nodes.map((n) => {
    const pos = positions.get(n.id)
    return pos ? { ...n, position: { x: pos.x, y: pos.y } } : n
  })
}
