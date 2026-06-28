import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.models.approval_task import ApprovalTask
from src.models.enums import ApprovalTaskStatus, WorkflowInstanceStatus
from src.models.workflow_definition import WorkflowDefinition
from src.models.workflow_instance import WorkflowInstance
from src.schemas.workflow import WorkflowDefinitionCreate, WorkflowDefinitionUpdate
from src.services.workflow_fsm import InstanceFSM


def _now() -> datetime:
    return datetime.now(timezone.utc)


# --------------------------------------------------------------------------- #
# Definitions
# --------------------------------------------------------------------------- #
async def create_definition(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user_id: uuid.UUID,
    data: WorkflowDefinitionCreate,
) -> WorkflowDefinition:
    definition = WorkflowDefinition(
        tenant_id=tenant_id,
        name=data.name,
        description=data.description,
        trigger_entity=data.trigger_entity,
        flow_json=data.flow_json,
        steps=[s.model_dump(mode="json") for s in data.steps],
        created_by=user_id,
        version=1,
        is_active=True,
    )
    db.add(definition)
    await db.flush()
    await db.refresh(definition)
    return definition


async def get_definition(
    db: AsyncSession, tenant_id: uuid.UUID, definition_id: uuid.UUID
) -> WorkflowDefinition:
    result = await db.execute(
        select(WorkflowDefinition).where(
            WorkflowDefinition.id == definition_id,
            WorkflowDefinition.tenant_id == tenant_id,
        )
    )
    definition = result.scalar_one_or_none()
    if definition is None:
        raise HTTPException(status_code=404, detail="Workflow definition not found")
    return definition


async def update_definition(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    definition_id: uuid.UUID,
    data: WorkflowDefinitionUpdate,
) -> WorkflowDefinition:
    definition = await get_definition(db, tenant_id, definition_id)
    payload = data.model_dump(exclude_unset=True)
    if "steps" in payload and payload["steps"] is not None:
        payload["steps"] = [
            s if isinstance(s, dict) else s.model_dump(mode="json")
            for s in payload["steps"]
        ]
    for key, value in payload.items():
        setattr(definition, key, value)
    # Editing a definition bumps its version.
    definition.version += 1
    await db.flush()
    await db.refresh(definition)
    return definition


async def deactivate_definition(
    db: AsyncSession, tenant_id: uuid.UUID, definition_id: uuid.UUID
) -> None:
    definition = await get_definition(db, tenant_id, definition_id)
    definition.is_active = False
    await db.flush()


# --------------------------------------------------------------------------- #
# Instances
# --------------------------------------------------------------------------- #
async def trigger_workflow(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    definition_id: uuid.UUID,
    entity_type: str,
    entity_id: str,
    initiated_by: uuid.UUID,
) -> WorkflowInstance:
    definition = await get_definition(db, tenant_id, definition_id)
    if not definition.is_active:
        raise HTTPException(status_code=400, detail="Definition is inactive")

    steps = definition.steps or []
    if not steps:
        raise HTTPException(
            status_code=400, detail="Definition has no approval steps"
        )

    snapshot = {
        "name": definition.name,
        "trigger_entity": definition.trigger_entity,
        "version": definition.version,
        "flow_json": definition.flow_json,
        "steps": steps,
    }

    fsm = InstanceFSM(WorkflowInstanceStatus.PENDING.value)
    fsm.start()  # PENDING -> IN_PROGRESS

    instance = WorkflowInstance(
        tenant_id=tenant_id,
        definition_id=definition.id,
        definition_snapshot=snapshot,
        entity_type=entity_type,
        entity_id=entity_id,
        status=WorkflowInstanceStatus(fsm.state),
        current_step_index=0,
        initiated_by=initiated_by,
    )
    db.add(instance)
    await db.flush()

    await _create_tasks_for_step(db, instance, 0)
    await db.flush()
    await db.refresh(instance)
    return instance


def _sorted_steps(instance: WorkflowInstance) -> list[dict]:
    steps = list(instance.definition_snapshot.get("steps", []))
    return sorted(steps, key=lambda s: s.get("step_index", 0))


async def _create_tasks_for_step(
    db: AsyncSession, instance: WorkflowInstance, step_index: int
) -> list[ApprovalTask]:
    steps = _sorted_steps(instance)
    if step_index >= len(steps):
        return []
    step = steps[step_index]

    due_at = None
    if step.get("due_in_days"):
        due_at = _now() + timedelta(days=int(step["due_in_days"]))

    assignee_id = step.get("assignee_id")
    task = ApprovalTask(
        instance_id=instance.id,
        step_index=step_index,
        step_name=step.get("name", f"Step {step_index + 1}"),
        assignee_id=uuid.UUID(assignee_id) if assignee_id else None,
        assignee_role=step.get("assignee_role"),
        status=ApprovalTaskStatus.PENDING,
        due_at=due_at,
    )
    db.add(task)
    await db.flush()
    _queue_task_notification(task.id)
    return [task]


async def process_approval(
    db: AsyncSession,
    task_id: uuid.UUID,
    user_id: uuid.UUID,
    decision: str,
    comment: str | None,
    user_role_names: list[str],
) -> WorkflowInstance:
    result = await db.execute(
        select(ApprovalTask)
        .options(selectinload(ApprovalTask.instance))
        .where(ApprovalTask.id == task_id)
    )
    task = result.scalar_one_or_none()
    if task is None:
        raise HTTPException(status_code=404, detail="Approval task not found")

    instance = task.instance
    if instance.status != WorkflowInstanceStatus.IN_PROGRESS:
        raise HTTPException(status_code=400, detail="Workflow is not in progress")
    if task.status != ApprovalTaskStatus.PENDING:
        raise HTTPException(status_code=400, detail="Task already decided")

    _authorize_decider(task, user_id, user_role_names)

    task.decided_by = user_id
    task.decided_at = _now()
    task.comment = comment

    if decision == "reject":
        if not comment:
            raise HTTPException(status_code=400, detail="Rejection requires a comment")
        task.status = ApprovalTaskStatus.REJECTED
        fsm = InstanceFSM(instance.status.value)
        fsm.reject()
        instance.status = WorkflowInstanceStatus(fsm.state)
        instance.completed_at = _now()
        await db.flush()
        _queue_result_notification(instance.id)
        return instance

    # Approve
    task.status = ApprovalTaskStatus.APPROVED
    await db.flush()

    if await _step_complete(db, instance, task.step_index):
        await _advance_workflow(db, instance)

    await db.flush()
    await db.refresh(instance)
    return instance


async def _step_complete(
    db: AsyncSession, instance: WorkflowInstance, step_index: int
) -> bool:
    result = await db.execute(
        select(ApprovalTask).where(
            ApprovalTask.instance_id == instance.id,
            ApprovalTask.step_index == step_index,
            ApprovalTask.status == ApprovalTaskStatus.PENDING,
        )
    )
    return result.scalar_one_or_none() is None


async def _advance_workflow(db: AsyncSession, instance: WorkflowInstance) -> None:
    steps = _sorted_steps(instance)
    next_index = instance.current_step_index + 1

    if next_index >= len(steps):
        fsm = InstanceFSM(instance.status.value)
        fsm.approve()
        instance.status = WorkflowInstanceStatus(fsm.state)
        instance.completed_at = _now()
        await db.flush()
        _queue_result_notification(instance.id)
        return

    instance.current_step_index = next_index
    await _create_tasks_for_step(db, instance, next_index)


async def cancel_instance(
    db: AsyncSession, tenant_id: uuid.UUID, instance_id: uuid.UUID
) -> WorkflowInstance:
    instance = await get_instance(db, tenant_id, instance_id)
    if instance.status not in (
        WorkflowInstanceStatus.PENDING,
        WorkflowInstanceStatus.IN_PROGRESS,
    ):
        raise HTTPException(status_code=400, detail="Cannot cancel a finished workflow")
    fsm = InstanceFSM(instance.status.value)
    fsm.cancel()
    instance.status = WorkflowInstanceStatus(fsm.state)
    instance.completed_at = _now()
    await db.flush()
    return instance


async def get_instance(
    db: AsyncSession, tenant_id: uuid.UUID, instance_id: uuid.UUID
) -> WorkflowInstance:
    result = await db.execute(
        select(WorkflowInstance)
        .options(selectinload(WorkflowInstance.tasks))
        .where(
            WorkflowInstance.id == instance_id,
            WorkflowInstance.tenant_id == tenant_id,
            WorkflowInstance.deleted_at.is_(None),
        )
    )
    instance = result.scalar_one_or_none()
    if instance is None:
        raise HTTPException(status_code=404, detail="Workflow instance not found")
    return instance


async def get_user_tasks(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user_id: uuid.UUID,
    user_role_names: list[str],
) -> list[ApprovalTask]:
    conditions = [ApprovalTask.assignee_id == user_id]
    if user_role_names:
        conditions.append(ApprovalTask.assignee_role.in_(user_role_names))

    result = await db.execute(
        select(ApprovalTask)
        .join(WorkflowInstance, ApprovalTask.instance_id == WorkflowInstance.id)
        .where(
            WorkflowInstance.tenant_id == tenant_id,
            ApprovalTask.status == ApprovalTaskStatus.PENDING,
            or_(*conditions),
        )
        .order_by(ApprovalTask.created_at.desc())
    )
    return list(result.scalars().all())


async def reassign_task(
    db: AsyncSession, task_id: uuid.UUID, new_assignee_id: uuid.UUID
) -> ApprovalTask:
    task = await db.get(ApprovalTask, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Approval task not found")
    if task.status != ApprovalTaskStatus.PENDING:
        raise HTTPException(status_code=400, detail="Cannot reassign a decided task")
    task.assignee_id = new_assignee_id
    task.assignee_role = None
    await db.flush()
    _queue_task_notification(task.id)
    return task


def _authorize_decider(
    task: ApprovalTask, user_id: uuid.UUID, user_role_names: list[str]
) -> None:
    if task.assignee_id is not None:
        if task.assignee_id == user_id:
            return
        raise HTTPException(status_code=403, detail="Task assigned to another user")
    if task.assignee_role is not None:
        if task.assignee_role in user_role_names:
            return
        raise HTTPException(
            status_code=403, detail="You do not hold the required role"
        )
    raise HTTPException(status_code=400, detail="Task has no assignee")


def _queue_task_notification(task_id: uuid.UUID) -> None:
    try:
        from src.tasks.notifications import send_approval_notification

        send_approval_notification.delay(str(task_id))
    except Exception:
        pass


def _queue_result_notification(instance_id: uuid.UUID) -> None:
    try:
        from src.tasks.notifications import send_approval_result

        send_approval_result.delay(str(instance_id))
    except Exception:
        pass
