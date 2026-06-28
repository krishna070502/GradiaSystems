import { format, formatDistanceToNow, isPast } from "date-fns"

export function formatDate(value?: string | null): string {
  if (!value) return "—"
  try {
    return format(new Date(value), "dd MMM yyyy, HH:mm")
  } catch {
    return value
  }
}

export function formatDay(value?: string | null): string {
  if (!value) return "—"
  try {
    return format(new Date(value), "dd MMM yyyy")
  } catch {
    return value
  }
}

export function fromNow(value?: string | null): string {
  if (!value) return "—"
  try {
    return formatDistanceToNow(new Date(value), { addSuffix: true })
  } catch {
    return value
  }
}

export function isOverdue(value?: string | null): boolean {
  if (!value) return false
  try {
    return isPast(new Date(value))
  } catch {
    return false
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 B"
  const units = ["B", "KB", "MB", "GB", "TB"]
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`
}

export function initials(first?: string, last?: string): string {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "?"
}
