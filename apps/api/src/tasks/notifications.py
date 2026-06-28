import uuid

from src.core.celery_app import celery_app
from src.core.config import settings
from src.tasks.db import run_async, with_session
from src.utils.email import send_email


@celery_app.task(name="notifications.send_approval_notification")
def send_approval_notification(task_id: str) -> bool:
    async def _load(session):
        from sqlalchemy import select
        from sqlalchemy.orm import selectinload

        from src.models.approval_task import ApprovalTask
        from src.models.user import User

        result = await session.execute(
            select(ApprovalTask)
            .options(selectinload(ApprovalTask.instance))
            .where(ApprovalTask.id == uuid.UUID(task_id))
        )
        task = result.scalar_one_or_none()
        if task is None:
            return None

        recipient_email = None
        if task.assignee_id:
            user = await session.get(User, task.assignee_id)
            recipient_email = user.email if user else None

        return {
            "email": recipient_email,
            "step_name": task.step_name,
            "role": task.assignee_role,
            "entity_type": task.instance.entity_type,
            "entity_id": task.instance.entity_id,
        }

    data = run_async(with_session(_load))
    if not data or not data.get("email"):
        return False

    html = f"""
    <h2>New approval task assigned</h2>
    <p>You have a pending approval: <strong>{data['step_name']}</strong></p>
    <p>Entity: {data['entity_type']} ({data['entity_id']})</p>
    <p><a href="{settings.FRONTEND_URL}/workflows/tasks">Open my tasks</a></p>
    """
    return send_email(data["email"], "New approval task", html)


@celery_app.task(name="notifications.send_approval_result")
def send_approval_result(instance_id: str) -> bool:
    async def _load(session):
        from src.models.user import User
        from src.models.workflow_instance import WorkflowInstance

        instance = await session.get(WorkflowInstance, uuid.UUID(instance_id))
        if instance is None:
            return None
        email = None
        if instance.initiated_by:
            user = await session.get(User, instance.initiated_by)
            email = user.email if user else None
        return {
            "email": email,
            "status": instance.status.value,
            "entity_type": instance.entity_type,
            "entity_id": instance.entity_id,
        }

    data = run_async(with_session(_load))
    if not data or not data.get("email"):
        return False

    html = f"""
    <h2>Workflow {data['status']}</h2>
    <p>Your workflow for {data['entity_type']} ({data['entity_id']}) is now
    <strong>{data['status']}</strong>.</p>
    """
    return send_email(data["email"], f"Workflow {data['status']}", html)


@celery_app.task(name="notifications.send_password_reset_email")
def send_password_reset_email(email: str, reset_token: str) -> bool:
    link = f"{settings.FRONTEND_URL}/reset-password?token={reset_token}"
    html = f"""
    <h2>Reset your password</h2>
    <p>Click the link below to reset your GradiaSystems password. It expires in
    {settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes.</p>
    <p><a href="{link}">Reset password</a></p>
    """
    return send_email(email, "Reset your GradiaSystems password", html)
