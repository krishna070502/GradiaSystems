import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Workflow,
  ListChecks,
  Inbox,
  FolderOpen,
  Hash,
  ScrollText,
  Settings,
  UserCircle,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  resource?: string
  action?: string
  badge?: "tasks"
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Users & Access",
    items: [
      {
        label: "Users",
        href: "/users",
        icon: Users,
        resource: "user",
        action: "read",
      },
      {
        label: "Roles",
        href: "/roles",
        icon: ShieldCheck,
        resource: "role",
        action: "read",
      },
    ],
  },
  {
    title: "Workflows",
    items: [
      {
        label: "Definitions",
        href: "/workflows/definitions",
        icon: Workflow,
        resource: "workflow_definition",
        action: "read",
      },
      {
        label: "Instances",
        href: "/workflows/instances",
        icon: ListChecks,
        resource: "workflow_instance",
        action: "read",
      },
      {
        label: "My Tasks",
        href: "/workflows/tasks",
        icon: Inbox,
        resource: "approval_task",
        action: "read",
        badge: "tasks",
      },
    ],
  },
  {
    title: "Operations",
    items: [
      {
        label: "Files",
        href: "/files",
        icon: FolderOpen,
        resource: "file",
        action: "read",
      },
      {
        label: "Document Numbers",
        href: "/document-numbers",
        icon: Hash,
        resource: "document_number",
        action: "read",
      },
    ],
  },
  {
    title: "Audit",
    items: [
      {
        label: "Audit Log",
        href: "/audit",
        icon: ScrollText,
        resource: "audit_log",
        action: "read",
      },
    ],
  },
  {
    title: "Settings",
    items: [
      { label: "Tenant Settings", href: "/settings", icon: Settings },
      { label: "Profile", href: "/settings/profile", icon: UserCircle },
    ],
  },
]
