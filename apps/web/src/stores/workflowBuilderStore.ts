import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type EdgeChange,
  type NodeChange,
} from "@xyflow/react"
import { create } from "zustand"

import { api } from "@/lib/api"
import type { WorkflowDefinition } from "@/lib/types"
import { computeLayout } from "@/components/workflow/elk"
import { extractSteps, validateWorkflow } from "@/components/workflow/validate"
import {
  NODE_DEFAULTS,
  type ValidationResult,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowNodeData,
  type WorkflowNodeType,
} from "@/components/workflow/types"

let nodeCounter = 0
function nextId(type: string) {
  nodeCounter += 1
  return `${type}-${Date.now()}-${nodeCounter}`
}

interface WorkflowBuilderState {
  definitionId: string | null
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  selectedNodeId: string | null
  workflowName: string
  description: string
  triggerEntity: string
  isDirty: boolean
  saving: boolean

  onNodesChange: (changes: NodeChange[]) => void
  onEdgesChange: (changes: EdgeChange[]) => void
  onConnect: (connection: Connection) => void
  setNodes: (nodes: WorkflowNode[]) => void
  setEdges: (edges: WorkflowEdge[]) => void
  addNode: (type: WorkflowNodeType, position: { x: number; y: number }) => void
  selectNode: (id: string | null) => void
  updateNodeData: (id: string, data: Partial<WorkflowNodeData>) => void
  removeSelected: () => void
  setWorkflowName: (name: string) => void
  setDescription: (d: string) => void
  setTriggerEntity: (e: string) => void
  reset: () => void
  loadWorkflow: (definition: WorkflowDefinition) => void
  validate: () => ValidationResult
  autoLayout: () => Promise<void>
  saveWorkflow: () => Promise<WorkflowDefinition>
}

export const useWorkflowBuilder = create<WorkflowBuilderState>((set, get) => ({
  definitionId: null,
  nodes: [],
  edges: [],
  selectedNodeId: null,
  workflowName: "Untitled Workflow",
  description: "",
  triggerEntity: "Invoice",
  isDirty: false,
  saving: false,

  onNodesChange: (changes) =>
    set((s) => ({
      nodes: applyNodeChanges(changes, s.nodes) as WorkflowNode[],
      isDirty: true,
    })),

  onEdgesChange: (changes) =>
    set((s) => ({
      edges: applyEdgeChanges(changes, s.edges),
      isDirty: true,
    })),

  onConnect: (connection) =>
    set((s) => {
      const source = s.nodes.find((n) => n.id === connection.source)
      const target = s.nodes.find((n) => n.id === connection.target)
      // Connection validation: trigger -> approval|condition only; end has no source.
      if (source?.type === "end") return s
      if (target?.type === "trigger") return s
      if (
        source?.type === "trigger" &&
        target &&
        !["approval", "condition"].includes(target.type ?? "")
      ) {
        return s
      }
      return {
        edges: addEdge(
          { ...connection, type: "custom", animated: true },
          s.edges
        ),
        isDirty: true,
      }
    }),

  setNodes: (nodes) => set({ nodes, isDirty: true }),
  setEdges: (edges) => set({ edges, isDirty: true }),

  addNode: (type, position) =>
    set((s) => {
      if (type === "trigger" && s.nodes.some((n) => n.type === "trigger")) {
        return s
      }
      const id = nextId(type)
      const data = { ...NODE_DEFAULTS[type] }
      const node: WorkflowNode = { id, type, position, data }
      return { nodes: [...s.nodes, node], selectedNodeId: id, isDirty: true }
    }),

  selectNode: (id) => set({ selectedNodeId: id }),

  updateNodeData: (id, data) =>
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, ...data } } : n
      ),
      isDirty: true,
    })),

  removeSelected: () =>
    set((s) => {
      if (!s.selectedNodeId) return s
      return {
        nodes: s.nodes.filter((n) => n.id !== s.selectedNodeId),
        edges: s.edges.filter(
          (e) =>
            e.source !== s.selectedNodeId && e.target !== s.selectedNodeId
        ),
        selectedNodeId: null,
        isDirty: true,
      }
    }),

  setWorkflowName: (workflowName) => set({ workflowName, isDirty: true }),
  setDescription: (description) => set({ description, isDirty: true }),
  setTriggerEntity: (triggerEntity) => set({ triggerEntity, isDirty: true }),

  reset: () =>
    set({
      definitionId: null,
      nodes: [],
      edges: [],
      selectedNodeId: null,
      workflowName: "Untitled Workflow",
      description: "",
      triggerEntity: "Invoice",
      isDirty: false,
    }),

  loadWorkflow: (definition) => {
    const flow = definition.flow_json ?? { nodes: [], edges: [] }
    set({
      definitionId: definition.id,
      nodes: (flow.nodes as WorkflowNode[]) ?? [],
      edges: (flow.edges as WorkflowEdge[]) ?? [],
      workflowName: definition.name,
      description: definition.description ?? "",
      triggerEntity: definition.trigger_entity,
      selectedNodeId: null,
      isDirty: false,
    })
  },

  validate: () => {
    const { nodes, edges } = get()
    return validateWorkflow(nodes, edges)
  },

  autoLayout: async () => {
    const { nodes, edges } = get()
    const laidOut = await computeLayout(nodes, edges)
    set({ nodes: laidOut, isDirty: true })
  },

  saveWorkflow: async () => {
    const state = get()
    set({ saving: true })
    try {
      const trigger = state.nodes.find((n) => n.type === "trigger")
      const triggerEntity =
        (trigger?.data as { triggerEntity?: string })?.triggerEntity ??
        state.triggerEntity

      const payload = {
        name: state.workflowName,
        description: state.description,
        trigger_entity: triggerEntity,
        flow_json: {
          nodes: state.nodes,
          edges: state.edges,
        },
        steps: extractSteps(state.nodes, state.edges),
      }

      let definition: WorkflowDefinition
      if (state.definitionId) {
        const res = await api.patch<{ data: WorkflowDefinition }>(
          `/workflows/definitions/${state.definitionId}`,
          payload
        )
        definition = res.data.data
      } else {
        const res = await api.post<{ data: WorkflowDefinition }>(
          "/workflows/definitions",
          payload
        )
        definition = res.data.data
      }

      set({ definitionId: definition.id, isDirty: false, saving: false })
      return definition
    } catch (err) {
      set({ saving: false })
      throw err
    }
  },
}))
