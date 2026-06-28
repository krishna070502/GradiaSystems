export interface ApiSuccess<T> {
  success: true
  data: T
  message: string
}

export interface ApiError {
  success: false
  message: string
  detail?: unknown
}

export interface Paginated<T> {
  success: true
  data: T[]
  total: number
  page: number
  limit: number
  total_pages: number
}

export interface RoleBrief {
  id: string
  name: string
}

export interface User {
  id: string
  email: string
  first_name: string
  last_name: string
  avatar_url?: string | null
  is_active: boolean
  is_email_verified: boolean
  tenant_id: string
  created_at: string
  roles: RoleBrief[]
}

export interface Tenant {
  id: string
  name: string
  slug: string
  plan: "FREE" | "PRO" | "ENTERPRISE"
  is_active: boolean
  settings: Record<string, unknown>
  created_at: string
}

export interface Permission {
  resource: string
  action: string
}

export interface Role {
  id: string
  tenant_id: string
  name: string
  description?: string | null
  is_system: boolean
  created_at: string
  permissions?: Permission[]
}

export interface AuditLog {
  id: string
  tenant_id?: string | null
  user_id?: string | null
  user_email?: string | null
  action: string
  entity_name: string
  entity_id?: string | null
  old_value?: Record<string, unknown> | null
  new_value?: Record<string, unknown> | null
  ip_address?: string | null
  user_agent?: string | null
  request_id?: string | null
  created_at: string
}

export type WorkflowInstanceStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"

export type ApprovalTaskStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SKIPPED"

export interface WorkflowStep {
  step_index: number
  name: string
  node_id?: string
  assignee_type: "user" | "role" | "department"
  assignee_id?: string | null
  assignee_role?: string | null
  due_in_days?: number | null
  requires_all: boolean
}

export interface FlowJson {
  nodes: unknown[]
  edges: unknown[]
  viewport?: { x: number; y: number; zoom: number }
}

export interface WorkflowDefinition {
  id: string
  tenant_id: string
  name: string
  description?: string | null
  trigger_entity: string
  flow_json: FlowJson
  steps: WorkflowStep[]
  is_active: boolean
  version: number
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface ApprovalTask {
  id: string
  instance_id: string
  step_index: number
  step_name: string
  assignee_id?: string | null
  assignee_role?: string | null
  status: ApprovalTaskStatus
  comment?: string | null
  decided_by?: string | null
  decided_at?: string | null
  due_at?: string | null
  created_at: string
}

export interface WorkflowInstance {
  id: string
  tenant_id: string
  definition_id: string
  entity_type: string
  entity_id: string
  status: WorkflowInstanceStatus
  current_step_index: number
  initiated_by?: string | null
  created_at: string
  completed_at?: string | null
  definition_snapshot?: { steps: WorkflowStep[]; flow_json?: FlowJson; name?: string }
  tasks?: ApprovalTask[]
}

export interface FileRecord {
  id: string
  tenant_id: string
  uploaded_by?: string | null
  original_name: string
  storage_key: string
  mime_type: string
  file_size: number
  entity_type?: string | null
  entity_id?: string | null
  created_at: string
  url?: string
}

export interface PresignedUrlResponse {
  url: string
  expires_in: number
}

export interface DocumentSeries {
  id: string
  tenant_id: string
  prefix: string
  last_number: number
  format_pattern: string
  created_at: string
}

export interface AuthResult {
  access_token: string
  refresh_token: string
  token_type: string
  user: User
  tenant_id?: string
}
