"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { useAuthStore } from "@/stores/authStore"

export default function Home() {
  const router = useRouter()
  const { isAuthenticated, hydrated } = useAuthStore()

  useEffect(() => {
    if (!hydrated) return
    router.replace(isAuthenticated ? "/dashboard" : "/login")
  }, [hydrated, isAuthenticated, router])

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-muted-foreground text-sm">Loading GradiaSystems…</div>
    </div>
  )
}
