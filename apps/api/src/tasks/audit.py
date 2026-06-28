import uuid

from src.core.celery_app import celery_app
from src.tasks.db import run_async, with_session


@celery_app.task(name="audit.write_audit_log")
def write_audit_log(audit_data: dict) -> str:
    """Async-safe audit writer. Accepts a serialized audit record."""

    async def _write(session):
        from src.models.audit_log import AuditLog

        def _to_uuid(value):
            return uuid.UUID(value) if value else None

        log = AuditLog(
            tenant_id=_to_uuid(audit_data.get("tenant_id")),
            user_id=_to_uuid(audit_data.get("user_id")),
            user_email=audit_data.get("user_email"),
            action=audit_data.get("action", "UNKNOWN"),
            entity_name=audit_data.get("entity_name", "unknown"),
            entity_id=audit_data.get("entity_id"),
            old_value=audit_data.get("old_value"),
            new_value=audit_data.get("new_value"),
            ip_address=audit_data.get("ip_address"),
            user_agent=audit_data.get("user_agent"),
            request_id=audit_data.get("request_id"),
        )
        session.add(log)
        return str(log.id)

    return run_async(with_session(_write))
