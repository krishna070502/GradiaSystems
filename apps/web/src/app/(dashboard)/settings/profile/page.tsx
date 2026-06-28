"use client"

import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/PageHeader"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { api, apiErrorMessage } from "@/lib/api"
import { initials } from "@/lib/format"
import { useAuthStore } from "@/stores/authStore"

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const [firstName, setFirstName] = useState(user?.first_name ?? "")
  const [lastName, setLastName] = useState(user?.last_name ?? "")

  const save = useMutation({
    mutationFn: async () => {
      if (!user) return
      return api.patch(`/users/${user.id}`, {
        first_name: firstName,
        last_name: lastName,
      })
    },
    onSuccess: () => toast.success("Profile updated"),
    onError: (e) => toast.error(apiErrorMessage(e)),
  })

  return (
    <div className="max-w-2xl">
      <PageHeader title="Profile" description="Your account details" />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Personal information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarFallback className="text-lg">
                {initials(firstName, lastName)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium">{user?.email}</p>
              <p className="text-sm text-muted-foreground">
                {user?.is_email_verified ? "Email verified" : "Email not verified"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>First name</Label>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Last name</Label>
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>

          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            Save changes
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
