"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"
import { Bell } from "lucide-react"

import { cn } from "@/lib/utils"
import type { NotificationNodeData } from "../types"

export function NotificationNode({ data, selected }: NodeProps) {
  const d = data as NotificationNodeData
  return (
    <div
      className={cn(
        "w-52 rounded-lg border-2 bg-purple-50 px-4 py-3 shadow-sm dark:bg-purple-950/40",
        selected ? "border-purple-500 ring-2 ring-purple-300" : "border-purple-300"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-purple-500" />
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-purple-500 text-white">
          <Bell className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-purple-900 dark:text-purple-200">
            {d.label}
          </p>
          <p className="text-xs text-purple-700 dark:text-purple-400">
            {d.channel}
          </p>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-purple-500" />
    </div>
  )
}
