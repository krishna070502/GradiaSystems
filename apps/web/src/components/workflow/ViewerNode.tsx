"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"
import { Check, Clock, Loader2, X } from "lucide-react"

import { cn } from "@/lib/utils"

export interface ViewerNodeData extends Record<string, unknown> {
  title: string
  subtitle?: string
  state: "current" | "approved" | "rejected" | "pending" | "neutral"
  tooltip?: string
  hasTarget: boolean
  hasSource: boolean
}

const STATE_STYLES: Record<ViewerNodeData["state"], string> = {
  current: "border-blue-500 ring-4 ring-blue-200 bg-blue-50 dark:bg-blue-950/40",
  approved: "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40",
  rejected: "border-red-400 bg-red-50 dark:bg-red-950/40",
  pending: "border-zinc-300 bg-zinc-50 dark:bg-zinc-900",
  neutral: "border-zinc-300 bg-card",
}

export function ViewerNode({ data }: NodeProps) {
  const d = data as ViewerNodeData
  return (
    <div
      title={d.tooltip}
      className={cn(
        "relative w-52 rounded-lg border-2 px-4 py-3 shadow-sm",
        STATE_STYLES[d.state]
      )}
    >
      {d.hasTarget && <Handle type="target" position={Position.Top} />}
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm font-semibold">{d.title}</p>
        {d.state === "approved" && (
          <Check className="h-4 w-4 text-emerald-600" />
        )}
        {d.state === "rejected" && <X className="h-4 w-4 text-red-600" />}
        {d.state === "current" && (
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
        )}
        {d.state === "pending" && (
          <Clock className="h-4 w-4 text-zinc-400" />
        )}
      </div>
      {d.subtitle && (
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {d.subtitle}
        </p>
      )}
      {d.hasSource && <Handle type="source" position={Position.Bottom} />}
    </div>
  )
}
