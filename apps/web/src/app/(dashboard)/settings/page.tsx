"use client"

import { PageHeader } from "@/components/shared/PageHeader"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { useAuthStore } from "@/stores/authStore"

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user)
  const tenantId = useAuthStore((s) => s.tenantId)

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Tenant Settings"
        description="Your workspace configuration"
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workspace</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Tenant ID</Label>
            <Input value={tenantId ?? ""} readOnly className="font-mono text-xs" />
          </div>
          <div className="space-y-2">
            <Label>Your roles</Label>
            <div className="flex flex-wrap gap-2">
              {(user?.roles ?? []).map((r) => (
                <Badge key={r.id} variant="secondary">
                  {r.name}
                </Badge>
              ))}
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            This is an ERP boilerplate. Extend tenant settings (plan, branding,
            feature flags) via the <code>tenants</code> API and the{" "}
            <code>settings</code> JSON column.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
