"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"
import { CheckSquare, Clock, Users } from "lucide-react"

import { cn } from "@/lib/utils"
import type { ApprovalStepNodeData } from "../types"

export function ApprovalStepNode({ data, selected }: NodeProps) {
  const d = data as ApprovalStepNodeData
  const assignee =
    d.assigneeType === "role"
      ? d.assigneeRole ?? "—"
      : d.assigneeType === "user"
        ? "Specific user"
        : "Department"

  return (
    <div
      className={cn(
        "w-52 rounded-lg border-2 bg-blue-50 px-4 py-3 shadow-sm dark:bg-blue-950/40",
        selected ? "border-blue-500 ring-2 ring-blue-300" : "border-blue-300"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-blue-500" />
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-500 text-white">
          <CheckSquare className="h-4 w-4" />
        </div>
        <p className="flex-1 truncate text-sm font-semibold text-blue-900 dark:text-blue-200">
          {d.stepName}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs text-blue-700 dark:text-blue-300">
        <span className="inline-flex items-center gap-1">
          <Users className="h-3 w-3" />
          {assignee}
        </span>
        {d.dueInDays ? (
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {d.dueInDays}d
          </span>
        ) : null}
        {d.requiresAll ? <span>· all must approve</span> : null}
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-blue-500" />
    </div>
  )
}
