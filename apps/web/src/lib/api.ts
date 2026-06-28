import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios"

import { useAuthStore } from "@/stores/authStore"

const API_ROOT = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"

export const api = axios.create({
  baseURL: `${API_ROOT}/api/v1`,
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
})

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const { accessToken, tenantId } = useAuthStore.getState()
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  if (tenantId) config.headers["X-Tenant-ID"] = tenantId
  return config
})

// Shared refresh: all concurrent 401s await the SAME refresh call so the
// rotating refresh token is only exchanged once (avoids revoked-token logouts).
let refreshPromise: Promise<void> | null = null

function refreshOnce(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = useAuthStore
      .getState()
      .refreshToken()
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined

    const isAuthRoute = original?.url?.includes("/auth/")

    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !isAuthRoute
    ) {
      original._retry = true
      try {
        await refreshOnce()
        return api.request(original)
      } catch {
        useAuthStore.getState().logout()
        if (typeof window !== "undefined") {
          window.location.href = "/login"
        }
        return Promise.reject(error)
      }
    }
    return Promise.reject(error)
  }
)

export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined
    return data?.message ?? error.message
  }
  return "Something went wrong"
}
