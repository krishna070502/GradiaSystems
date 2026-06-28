"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"
import { Play } from "lucide-react"

import { cn } from "@/lib/utils"
import type { TriggerNodeData } from "../types"

export function TriggerNode({ data, selected }: NodeProps) {
  const d = data as TriggerNodeData
  return (
    <div
      className={cn(
        "w-52 rounded-lg border-2 bg-emerald-50 px-4 py-3 shadow-sm dark:bg-emerald-950/40",
        selected ? "border-emerald-500 ring-2 ring-emerald-300" : "border-emerald-300"
      )}
    >
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white">
          <Play className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
            {d.label}
          </p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400">
            on {d.triggerEntity}
          </p>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-emerald-500" />
    </div>
  )
}
