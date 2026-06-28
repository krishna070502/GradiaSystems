"use client"

import { useQuery } from "@tanstack/react-query"

import { api } from "@/lib/api"
import type { Paginated, Role, User } from "@/lib/types"

export function useRoles() {
  return useQuery({
    queryKey: ["roles", "all"],
    queryFn: async () =>
      (await api.get<Paginated<Role>>("/roles/?limit=100")).data.data,
  })
}

export function useUsers() {
  return useQuery({
    queryKey: ["users", "all"],
    queryFn: async () =>
      (await api.get<Paginated<User>>("/users/?limit=100")).data.data,
  })
}
