import uuid
from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from src.models.enums import ApprovalTaskStatus, WorkflowInstanceStatus
from src.schemas.common import ORMModel


class WorkflowStep(BaseModel):
    step_index: int
    name: str
    node_id: Optional[str] = None
    assignee_type: str = Field(default="role", description="user | role | department")
    assignee_id: Optional[uuid.UUID] = None
    assignee_role: Optional[str] = None
    due_in_days: Optional[int] = None
    requires_all: bool = False


class WorkflowDefinitionCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    description: Optional[str] = None
    trigger_entity: str = Field(min_length=1, max_length=120)
    flow_json: dict[str, Any] = Field(default_factory=dict)
    steps: list[WorkflowStep] = Field(default_factory=list)


class WorkflowDefinitionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    trigger_entity: Optional[str] = None
    flow_json: Optional[dict[str, Any]] = None
    steps: Optional[list[WorkflowStep]] = None
    is_active: Optional[bool] = None


class WorkflowDefinitionRead(ORMModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    description: Optional[str] = None
    trigger_entity: str
    flow_json: dict[str, Any]
    steps: list[dict[str, Any]]
    is_active: bool
    version: int
    created_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime


class ApprovalTaskRead(ORMModel):
    id: uuid.UUID
    instance_id: uuid.UUID
    step_index: int
    step_name: str
    assignee_id: Optional[uuid.UUID] = None
    assignee_role: Optional[str] = None
    status: ApprovalTaskStatus
    comment: Optional[str] = None
    decided_by: Optional[uuid.UUID] = None
    decided_at: Optional[datetime] = None
    due_at: Optional[datetime] = None
    created_at: datetime


class WorkflowInstanceRead(ORMModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    definition_id: uuid.UUID
    entity_type: str
    entity_id: str
    status: WorkflowInstanceStatus
    current_step_index: int
    initiated_by: Optional[uuid.UUID] = None
    created_at: datetime
    completed_at: Optional[datetime] = None


class WorkflowInstanceDetail(WorkflowInstanceRead):
    definition_snapshot: dict[str, Any]
    tasks: list[ApprovalTaskRead] = []


class TriggerWorkflowRequest(BaseModel):
    definition_id: uuid.UUID
    entity_type: str
    entity_id: str


class ApprovalDecisionRequest(BaseModel):
    comment: Optional[str] = None


class RejectDecisionRequest(BaseModel):
    comment: str = Field(min_length=1, description="Comment is required for rejection")


class ReassignRequest(BaseModel):
    assignee_id: uuid.UUID
