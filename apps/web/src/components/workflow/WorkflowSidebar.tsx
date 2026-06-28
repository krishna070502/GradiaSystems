"use client"

import { CheckSquare, GitBranch, Bell, Flag, Play } from "lucide-react"

import type { WorkflowNodeType } from "./types"

const PALETTE: {
  group: string
  items: { type: WorkflowNodeType; label: string; icon: React.ElementType }[]
}[] = [
  { group: "Triggers", items: [{ type: "trigger", label: "Start Trigger", icon: Play }] },
  {
    group: "Steps",
    items: [
      { type: "approval", label: "Approval Step", icon: CheckSquare },
      { type: "condition", label: "Condition", icon: GitBranch },
      { type: "notification", label: "Notification", icon: Bell },
    ],
  },
  { group: "End", items: [{ type: "end", label: "End Node", icon: Flag }] },
]

const COLORS: Record<WorkflowNodeType, string> = {
  trigger: "text-emerald-600",
  approval: "text-blue-600",
  condition: "text-orange-600",
  notification: "text-purple-600",
  end: "text-red-600",
}

export function WorkflowSidebar() {
  function onDragStart(event: React.DragEvent, type: WorkflowNodeType) {
    event.dataTransfer.setData("application/gradia-node", type)
    event.dataTransfer.effectAllowed = "move"
  }

  return (
    <aside className="w-56 shrink-0 border-r bg-card p-3">
      <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Node Palette
      </p>
      <div className="space-y-4">
        {PALETTE.map((section) => (
          <div key={section.group}>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {section.group}
            </p>
            <div className="space-y-1.5">
              {section.items.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.type}
                    draggable
                    onDragStart={(e) => onDragStart(e, item.type)}
                    className="flex cursor-grab items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm shadow-sm transition-colors hover:bg-muted active:cursor-grabbing"
                  >
                    <Icon className={`h-4 w-4 ${COLORS[item.type]}`} />
                    {item.label}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Drag a node onto the canvas, then click it to configure.
      </p>
    </aside>
  )
}
