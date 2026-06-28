"use client"

import { WorkflowBuilder } from "@/components/workflow/WorkflowBuilder"

export default function NewWorkflowPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">
        New Workflow
      </h1>
      <WorkflowBuilder />
    </div>
  )
}
