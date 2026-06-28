import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.core.dependencies import get_current_tenant, require_permission
from src.models.tenant import Tenant
from src.models.user import User
from src.schemas.common import MessageResponse, SuccessResponse
from src.schemas.file import FileRead, FileWithUrl, PresignedUrlResponse
from src.services import file_service
from src.utils.pagination import (
    PaginationParams,
    build_page,
    pagination_params,
)

router = APIRouter()


@router.get("/")
async def list_files(
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "file")),
    params: PaginationParams = Depends(pagination_params),
):
    rows, total = await file_service.list_files(
        db, tenant.id, params.offset, params.limit
    )
    items = [FileRead.model_validate(r) for r in rows]
    return build_page(items, total, params)


@router.post("/upload", response_model=SuccessResponse[FileWithUrl])
async def upload(
    file: UploadFile = File(...),
    entity_type: Optional[str] = Form(default=None),
    entity_id: Optional[str] = Form(default=None),
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    user: User = Depends(require_permission("create", "file")),
):
    result = await file_service.upload_file(
        db, tenant.id, user.id, file, entity_type, entity_id
    )
    payload = FileWithUrl.model_validate(result["file"])
    payload.url = result["url"]
    return SuccessResponse(data=payload, message="File uploaded")


@router.get(
    "/{file_id}/presigned", response_model=SuccessResponse[PresignedUrlResponse]
)
async def presigned(
    file_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "file")),
):
    result = await file_service.get_presigned_url(db, file_id, tenant.id)
    return SuccessResponse(
        data=PresignedUrlResponse(**result), message="Presigned URL"
    )


@router.delete("/{file_id}", response_model=MessageResponse)
async def delete_file(
    file_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("delete", "file")),
):
    await file_service.delete_file(db, file_id, tenant.id)
    return MessageResponse(message="File deleted")
