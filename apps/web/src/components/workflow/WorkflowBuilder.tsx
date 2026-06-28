"use client"

import { useEffect } from "react"

import { ErrorBoundary } from "@/components/ErrorBoundary"
import { useWorkflowBuilder } from "@/stores/workflowBuilderStore"
import type { WorkflowDefinition } from "@/lib/types"
import { WorkflowCanvas } from "./WorkflowCanvas"
import { WorkflowConfigPanel } from "./WorkflowConfigPanel"
import { WorkflowSidebar } from "./WorkflowSidebar"
import { WorkflowToolbar } from "./WorkflowToolbar"

export function WorkflowBuilder({
  definition,
}: {
  definition?: WorkflowDefinition
}) {
  const { reset, loadWorkflow } = useWorkflowBuilder()

  useEffect(() => {
    if (definition) {
      loadWorkflow(definition)
    } else {
      reset()
    }
    return () => reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [definition?.id])

  return (
    <ErrorBoundary fallbackTitle="The workflow builder crashed">
      <div className="flex h-[calc(100vh-7rem)] flex-col overflow-hidden rounded-lg border bg-background">
        <WorkflowToolbar />
        <div className="flex flex-1 overflow-hidden">
          <WorkflowSidebar />
          <div className="flex-1">
            <WorkflowCanvas />
          </div>
          <WorkflowConfigPanel />
        </div>
      </div>
    </ErrorBoundary>
  )
}
