"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"
import { GitBranch } from "lucide-react"

import { cn } from "@/lib/utils"
import type { ConditionNodeData } from "../types"

export function ConditionNode({ data, selected }: NodeProps) {
  const d = data as ConditionNodeData
  return (
    <div
      className={cn(
        "w-56 rounded-lg border-2 bg-orange-50 px-4 py-3 shadow-sm dark:bg-orange-950/40",
        selected ? "border-orange-500 ring-2 ring-orange-300" : "border-orange-300"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-orange-500" />
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-orange-500 text-white">
          <GitBranch className="h-4 w-4" />
        </div>
        <p className="truncate text-sm font-semibold text-orange-900 dark:text-orange-200">
          {d.label}
        </p>
      </div>
      <p className="mt-2 rounded bg-orange-100 px-2 py-1 font-mono text-xs text-orange-800 dark:bg-orange-900/50 dark:text-orange-300">
        {d.expression}
      </p>
      <div className="mt-2 flex justify-between text-[10px] font-medium uppercase tracking-wide text-orange-700 dark:text-orange-400">
        <span>✗ {d.falseLabel}</span>
        <span>{d.trueLabel} ✓</span>
      </div>
      <Handle
        id="false"
        type="source"
        position={Position.Left}
        className="!bg-red-500"
        style={{ top: "auto", bottom: 14 }}
      />
      <Handle
        id="true"
        type="source"
        position={Position.Right}
        className="!bg-emerald-500"
        style={{ top: "auto", bottom: 14 }}
      />
    </div>
  )
}
