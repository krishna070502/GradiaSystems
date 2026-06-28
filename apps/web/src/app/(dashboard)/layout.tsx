"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { Sidebar } from "@/components/layout/Sidebar"
import { Topbar } from "@/components/layout/Topbar"
import { useAuthStore } from "@/stores/authStore"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const { isAuthenticated, accessToken, hydrated, refreshToken } = useAuthStore()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    if (!hydrated) return
    let cancelled = false

    async function ensureSession() {
      if (!isAuthenticated) {
        router.replace("/login")
        return
      }
      // Access token lives in memory only; re-mint it from the refresh cookie.
      if (!accessToken) {
        try {
          await refreshToken()
        } catch {
          if (!cancelled) router.replace("/login")
          return
        }
      }
      if (!cancelled) setChecking(false)
    }

    ensureSession()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, isAuthenticated])

  if (!hydrated || checking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-muted-foreground">Loading workspace…</div>
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto bg-muted/20 p-6">{children}</main>
      </div>
    </div>
  )
}
