"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { LayoutGrid, Loader2, Save, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useWorkflowBuilder } from "@/stores/workflowBuilderStore"
import { apiErrorMessage } from "@/lib/api"

export function WorkflowToolbar() {
  const router = useRouter()
  const {
    workflowName,
    setWorkflowName,
    isDirty,
    saving,
    validate,
    autoLayout,
    saveWorkflow,
  } = useWorkflowBuilder()
  const [layouting, setLayouting] = useState(false)

  async function handleSave() {
    const result = validate()
    if (!result.valid) {
      toast.error(result.errors[0] ?? "Workflow is invalid")
      return
    }
    try {
      const def = await saveWorkflow()
      toast.success("Workflow saved")
      router.push(`/workflows/definitions/${def.id}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
  }

  function handleValidate() {
    const result = validate()
    if (result.valid) {
      toast.success(
        result.warnings.length
          ? `Valid, with ${result.warnings.length} warning(s)`
          : "Workflow is valid ✓"
      )
    } else {
      toast.error(`${result.errors.length} issue(s): ${result.errors[0]}`)
    }
  }

  async function handleLayout() {
    setLayouting(true)
    try {
      await autoLayout()
      toast.success("Auto-arranged")
    } finally {
      setLayouting(false)
    }
  }

  return (
    <div className="flex items-center gap-2 border-b bg-card px-4 py-2">
      <Input
        value={workflowName}
        onChange={(e) => setWorkflowName(e.target.value)}
        className="max-w-xs font-medium"
        placeholder="Workflow name"
      />
      {isDirty && (
        <Badge variant="outline" className="text-amber-600">
          Unsaved
        </Badge>
      )}
      <div className="ml-auto flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={handleLayout} disabled={layouting}>
          {layouting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <LayoutGrid className="mr-2 h-4 w-4" />
          )}
          Auto-layout
        </Button>
        <Button variant="outline" size="sm" onClick={handleValidate}>
          <ShieldCheck className="mr-2 h-4 w-4" />
          Validate
        </Button>
        <Button size="sm" onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Save
        </Button>
      </div>
    </div>
  )
}
