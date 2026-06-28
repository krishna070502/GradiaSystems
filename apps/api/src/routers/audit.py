import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.core.dependencies import get_current_tenant, require_permission
from src.models.audit_log import AuditLog
from src.models.tenant import Tenant
from src.models.user import User
from src.schemas.audit import AuditLogRead
from src.schemas.common import SuccessResponse
from src.utils.pagination import PaginationParams, build_page, pagination_params

router = APIRouter()


@router.get("/")
async def list_audit_logs(
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "audit_log")),
    params: PaginationParams = Depends(pagination_params),
    entity_name: Optional[str] = Query(default=None),
    user_id: Optional[uuid.UUID] = Query(default=None),
    action: Optional[str] = Query(default=None),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
):
    stmt = select(AuditLog).where(AuditLog.tenant_id == tenant.id)
    if entity_name:
        stmt = stmt.where(AuditLog.entity_name == entity_name)
    if user_id:
        stmt = stmt.where(AuditLog.user_id == user_id)
    if action:
        stmt = stmt.where(AuditLog.action == action)
    if date_from:
        stmt = stmt.where(AuditLog.created_at >= date_from)
    if date_to:
        stmt = stmt.where(AuditLog.created_at <= date_to)

    sort_col = getattr(AuditLog, params.sort_by, AuditLog.created_at)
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
    items = [AuditLogRead.model_validate(r) for r in rows]
    return build_page(items, total, params)


@router.get(
    "/{entity_name}/{entity_id}",
    response_model=SuccessResponse[list[AuditLogRead]],
)
async def entity_history(
    entity_name: str,
    entity_id: str,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "audit_log")),
):
    rows = (
        await db.execute(
            select(AuditLog)
            .where(
                AuditLog.tenant_id == tenant.id,
                AuditLog.entity_name == entity_name,
                AuditLog.entity_id == entity_id,
            )
            .order_by(AuditLog.created_at.desc())
        )
    ).scalars().all()
    items = [AuditLogRead.model_validate(r) for r in rows]
    return SuccessResponse(data=items, message="Audit history")
