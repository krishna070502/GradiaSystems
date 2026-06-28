import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.core.dependencies import (
    get_current_tenant,
    get_current_user,
    require_permission,
)
from src.models.tenant import Tenant
from src.models.user import User
from src.models.workflow_definition import WorkflowDefinition
from src.models.workflow_instance import WorkflowInstance
from src.schemas.common import MessageResponse, SuccessResponse
from src.schemas.workflow import (
    ApprovalDecisionRequest,
    ApprovalTaskRead,
    ReassignRequest,
    RejectDecisionRequest,
    TriggerWorkflowRequest,
    WorkflowDefinitionCreate,
    WorkflowDefinitionRead,
    WorkflowDefinitionUpdate,
    WorkflowInstanceDetail,
    WorkflowInstanceRead,
)
from src.services import casbin_service, workflow_service
from src.utils.pagination import PaginationParams, build_page, pagination_params

router = APIRouter()


# --------------------------------------------------------------------------- #
# Definitions
# --------------------------------------------------------------------------- #
@router.post("/definitions", response_model=SuccessResponse[WorkflowDefinitionRead])
async def create_definition(
    data: WorkflowDefinitionCreate,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(require_permission("create", "workflow_definition")),
):
    definition = await workflow_service.create_definition(db, tenant.id, user.id, data)
    return SuccessResponse(
        data=WorkflowDefinitionRead.model_validate(definition),
        message="Workflow definition created",
    )


@router.get("/definitions")
async def list_definitions(
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "workflow_definition")),
    params: PaginationParams = Depends(pagination_params),
    trigger_entity: Optional[str] = Query(default=None),
):
    stmt = select(WorkflowDefinition).where(WorkflowDefinition.tenant_id == tenant.id)
    if trigger_entity:
        stmt = stmt.where(WorkflowDefinition.trigger_entity == trigger_entity)
    sort_col = getattr(
        WorkflowDefinition, params.sort_by, WorkflowDefinition.created_at
    )
    stmt = stmt.order_by(
        sort_col.desc() if params.sort_order == "desc" else sort_col.asc()
    )
    total = (
        await db.execute(
            select(func.count()).select_from(stmt.order_by(None).subquery())
        )
    ).scalar_one()
    rows = (
        await db.execute(stmt.offset(params.offset).limit(params.limit))
    ).scalars().all()
    items = [WorkflowDefinitionRead.model_validate(d) for d in rows]
    return build_page(items, total, params)


@router.get(
    "/definitions/{definition_id}",
    response_model=SuccessResponse[WorkflowDefinitionRead],
)
async def get_definition(
    definition_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "workflow_definition")),
):
    definition = await workflow_service.get_definition(db, tenant.id, definition_id)
    return SuccessResponse(
        data=WorkflowDefinitionRead.model_validate(definition), message="Definition"
    )


@router.patch(
    "/definitions/{definition_id}",
    response_model=SuccessResponse[WorkflowDefinitionRead],
)
async def update_definition(
    definition_id: uuid.UUID,
    data: WorkflowDefinitionUpdate,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "workflow_definition")),
):
    definition = await workflow_service.update_definition(
        db, tenant.id, definition_id, data
    )
    return SuccessResponse(
        data=WorkflowDefinitionRead.model_validate(definition),
        message="Definition updated (new version)",
    )


@router.delete("/definitions/{definition_id}", response_model=MessageResponse)
async def delete_definition(
    definition_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("delete", "workflow_definition")),
):
    await workflow_service.deactivate_definition(db, tenant.id, definition_id)
    return MessageResponse(message="Definition deactivated")


# --------------------------------------------------------------------------- #
# Instances
# --------------------------------------------------------------------------- #
@router.post("/instances", response_model=SuccessResponse[WorkflowInstanceDetail])
async def trigger_workflow(
    body: TriggerWorkflowRequest,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(require_permission("update", "workflow_instance")),
):
    instance = await workflow_service.trigger_workflow(
        db,
        tenant.id,
        body.definition_id,
        body.entity_type,
        body.entity_id,
        user.id,
    )
    instance = await workflow_service.get_instance(db, tenant.id, instance.id)
    return SuccessResponse(
        data=WorkflowInstanceDetail.model_validate(instance),
        message="Workflow triggered",
    )


@router.get("/instances")
async def list_instances(
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "workflow_instance")),
    params: PaginationParams = Depends(pagination_params),
    status: Optional[str] = Query(default=None),
    entity_type: Optional[str] = Query(default=None),
):
    stmt = select(WorkflowInstance).where(
        WorkflowInstance.tenant_id == tenant.id,
        WorkflowInstance.deleted_at.is_(None),
    )
    if status:
        stmt = stmt.where(WorkflowInstance.status == status)
    if entity_type:
        stmt = stmt.where(WorkflowInstance.entity_type == entity_type)
    sort_col = getattr(WorkflowInstance, params.sort_by, WorkflowInstance.created_at)
    stmt = stmt.order_by(
        sort_col.desc() if params.sort_order == "desc" else sort_col.asc()
    )
    total = (
        await db.execute(
            select(func.count()).select_from(stmt.order_by(None).subquery())
        )
    ).scalar_one()
    rows = (
        await db.execute(stmt.offset(params.offset).limit(params.limit))
    ).scalars().all()
    items = [WorkflowInstanceRead.model_validate(i) for i in rows]
    return build_page(items, total, params)


@router.get(
    "/instances/{instance_id}",
    response_model=SuccessResponse[WorkflowInstanceDetail],
)
async def get_instance(
    instance_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "workflow_instance")),
):
    instance = await workflow_service.get_instance(db, tenant.id, instance_id)
    return SuccessResponse(
        data=WorkflowInstanceDetail.model_validate(instance), message="Instance"
    )


# --------------------------------------------------------------------------- #
# Tasks
# --------------------------------------------------------------------------- #
@router.get("/tasks/mine", response_model=SuccessResponse[list[ApprovalTaskRead]])
async def my_tasks(
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(require_permission("read", "approval_task")),
):
    roles = await casbin_service.get_roles_for_user(str(user.id), str(tenant.id))
    tasks = await workflow_service.get_user_tasks(db, tenant.id, user.id, roles)
    return SuccessResponse(
        data=[ApprovalTaskRead.model_validate(t) for t in tasks],
        message="My tasks",
    )


@router.post(
    "/tasks/{task_id}/approve",
    response_model=SuccessResponse[WorkflowInstanceRead],
)
async def approve_task(
    task_id: uuid.UUID,
    body: ApprovalDecisionRequest,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(require_permission("update", "approval_task")),
):
    roles = await casbin_service.get_roles_for_user(str(user.id), str(tenant.id))
    instance = await workflow_service.process_approval(
        db, task_id, user.id, "approve", body.comment, roles
    )
    return SuccessResponse(
        data=WorkflowInstanceRead.model_validate(instance), message="Task approved"
    )


@router.post(
    "/tasks/{task_id}/reject",
    response_model=SuccessResponse[WorkflowInstanceRead],
)
async def reject_task(
    task_id: uuid.UUID,
    body: RejectDecisionRequest,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(require_permission("update", "approval_task")),
):
    roles = await casbin_service.get_roles_for_user(str(user.id), str(tenant.id))
    instance = await workflow_service.process_approval(
        db, task_id, user.id, "reject", body.comment, roles
    )
    return SuccessResponse(
        data=WorkflowInstanceRead.model_validate(instance), message="Task rejected"
    )


@router.post(
    "/tasks/{task_id}/reassign",
    response_model=SuccessResponse[ApprovalTaskRead],
)
async def reassign_task(
    task_id: uuid.UUID,
    body: ReassignRequest,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "approval_task")),
):
    task = await workflow_service.reassign_task(db, task_id, body.assignee_id)
    return SuccessResponse(
        data=ApprovalTaskRead.model_validate(task), message="Task reassigned"
    )
