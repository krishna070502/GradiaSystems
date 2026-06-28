"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"
import { Flag } from "lucide-react"

import { cn } from "@/lib/utils"
import type { EndNodeData } from "../types"

export function EndNode({ data, selected }: NodeProps) {
  const d = data as EndNodeData
  return (
    <div
      className={cn(
        "w-48 rounded-lg border-2 bg-red-50 px-4 py-3 shadow-sm dark:bg-red-950/40",
        selected ? "border-red-500 ring-2 ring-red-300" : "border-red-300"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-red-500" />
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500 text-white">
          <Flag className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-red-900 dark:text-red-200">
            {d.label}
          </p>
          <p className="text-xs text-red-700 dark:text-red-400">{d.outcome}</p>
        </div>
      </div>
    </div>
  )
}
