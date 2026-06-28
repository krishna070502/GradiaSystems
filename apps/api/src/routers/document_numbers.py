from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.core.dependencies import get_current_tenant, require_permission
from src.models.document_number import DocumentNumber
from src.models.tenant import Tenant
from src.models.user import User
from src.schemas.common import SuccessResponse
from src.schemas.document_number import (
    DocumentNumberCreate,
    DocumentNumberRead,
    NextNumberResponse,
)
from src.services import document_number_service

router = APIRouter()


@router.post("/", response_model=SuccessResponse[DocumentNumberRead])
async def create_series(
    data: DocumentNumberCreate,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("create", "document_number")),
):
    exists = (
        await db.execute(
            select(DocumentNumber).where(
                DocumentNumber.tenant_id == tenant.id,
                DocumentNumber.prefix == data.prefix,
            )
        )
    ).scalar_one_or_none()
    if exists:
        raise HTTPException(status_code=409, detail="Series already exists")
    series = DocumentNumber(
        tenant_id=tenant.id,
        prefix=data.prefix,
        format_pattern=data.format_pattern,
        last_number=0,
    )
    db.add(series)
    await db.flush()
    await db.refresh(series)
    return SuccessResponse(
        data=DocumentNumberRead.model_validate(series), message="Series created"
    )


@router.get("/")
async def list_series(
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "document_number")),
):
    rows = (
        await db.execute(
            select(DocumentNumber)
            .where(DocumentNumber.tenant_id == tenant.id)
            .order_by(DocumentNumber.prefix)
        )
    ).scalars().all()
    return {
        "success": True,
        "data": [DocumentNumberRead.model_validate(r) for r in rows],
        "message": "Document number series",
    }


@router.post("/{prefix}/next", response_model=SuccessResponse[NextNumberResponse])
async def next_number(
    prefix: str,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "document_number")),
):
    result = await document_number_service.get_next_number(db, tenant.id, prefix)
    return SuccessResponse(
        data=NextNumberResponse(**result), message="Next number issued"
    )
