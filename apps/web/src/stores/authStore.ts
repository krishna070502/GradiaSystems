import axios from "axios"
import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"

import type { AuthResult, User } from "@/lib/types"

const API_ROOT = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"

// Shared in-flight refresh so concurrent callers (StrictMode double-mount,
// multiple 401s) exchange the rotating refresh token only once.
let refreshInFlight: Promise<void> | null = null

// Mirrors the backend Casbin policy matrix for client-side UI gating only.
// The server remains the source of truth for authorization.
const ROLE_PERMISSIONS: Record<string, Array<[string, string]>> = {
  SUPER_ADMIN: [["*", "manage"]],
  ADMIN: [
    ["user", "create"], ["user", "read"], ["user", "update"], ["user", "delete"],
    ["role", "create"], ["role", "read"], ["role", "update"], ["role", "delete"],
    ["workflow_definition", "create"], ["workflow_definition", "read"],
    ["workflow_definition", "update"], ["workflow_definition", "delete"],
    ["workflow_instance", "read"], ["workflow_instance", "update"],
    ["approval_task", "read"], ["approval_task", "update"],
    ["audit_log", "read"],
    ["file", "create"], ["file", "read"], ["file", "delete"],
    ["document_number", "create"], ["document_number", "read"], ["document_number", "update"],
  ],
  MANAGER: [
    ["user", "read"], ["user", "update"],
    ["workflow_definition", "read"],
    ["workflow_instance", "read"],
    ["approval_task", "read"], ["approval_task", "update"],
    ["file", "create"], ["file", "read"],
  ],
  STAFF: [
    ["approval_task", "read"], ["approval_task", "update"],
    ["file", "create"], ["file", "read"],
  ],
  VIEWER: [["*", "read"]],
}

function computePermission(
  roles: string[],
  action: string,
  resource: string
): boolean {
  for (const role of roles) {
    const perms = ROLE_PERMISSIONS[role] ?? []
    for (const [res, act] of perms) {
      const resOk = res === resource || res === "*"
      const actOk = act === action || act === "manage"
      if (resOk && actOk) return true
    }
  }
  return false
}

interface AuthState {
  user: User | null
  accessToken: string | null
  tenantId: string | null
  isAuthenticated: boolean
  hydrated: boolean
  setHydrated: (v: boolean) => void
  login: (email: string, password: string) => Promise<void>
  register: (payload: {
    email: string
    password: string
    first_name: string
    last_name: string
    tenant_name: string
  }) => Promise<void>
  logout: () => void
  refreshToken: () => Promise<void>
  hasPermission: (action: string, resource: string) => boolean
  hasRole: (role: string) => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      tenantId: null,
      isAuthenticated: false,
      hydrated: false,
      setHydrated: (v) => set({ hydrated: v }),

      login: async (email, password) => {
        const res = await axios.post<{ data: AuthResult }>(
          `${API_ROOT}/api/v1/auth/login`,
          { email, password },
          { withCredentials: true }
        )
        const { access_token, user } = res.data.data
        set({
          accessToken: access_token,
          user,
          tenantId: user.tenant_id,
          isAuthenticated: true,
        })
      },

      register: async (payload) => {
        const res = await axios.post<{ data: AuthResult }>(
          `${API_ROOT}/api/v1/auth/register`,
          payload,
          { withCredentials: true }
        )
        const { access_token, user, tenant_id } = res.data.data
        set({
          accessToken: access_token,
          user,
          tenantId: tenant_id ?? user.tenant_id,
          isAuthenticated: true,
        })
      },

      logout: () => {
        const token = get().accessToken
        axios
          .post(
            `${API_ROOT}/api/v1/auth/logout`,
            { refresh_token: "" },
            {
              withCredentials: true,
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            }
          )
          .catch(() => undefined)
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
        })
      },

      refreshToken: () => {
        // Deduplicate: StrictMode double-mounts and concurrent 401s must NOT
        // trigger multiple refreshes — the backend rotates (revokes) the
        // refresh token, so a second concurrent call would 401 and log out.
        if (refreshInFlight) return refreshInFlight
        refreshInFlight = (async () => {
          try {
            const res = await axios.post<{ data: AuthResult }>(
              `${API_ROOT}/api/v1/auth/refresh`,
              {},
              { withCredentials: true }
            )
            const { access_token, user } = res.data.data
            set({
              accessToken: access_token,
              user,
              tenantId: user.tenant_id,
              isAuthenticated: true,
            })
          } finally {
            refreshInFlight = null
          }
        })()
        return refreshInFlight
      },

      hasPermission: (action, resource) => {
        const roles = (get().user?.roles ?? []).map((r) => r.name)
        return computePermission(roles, action, resource)
      },

      hasRole: (role) =>
        (get().user?.roles ?? []).some((r) => r.name === role),
    }),
    {
      name: "gradia-auth",
      storage: createJSONStorage(() => localStorage),
      // Persist the access token too so a page reload restores the session
      // immediately; the rotating refresh token (httpOnly cookie) is only a
      // fallback when the access token has expired.
      partialize: (state) => ({
        user: state.user,
        tenantId: state.tenantId,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true)
      },
    }
  )
)
