import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.core.dependencies import require_permission
from src.models.tenant import Tenant
from src.models.user import User
from src.schemas.common import MessageResponse, SuccessResponse
from src.schemas.tenant import TenantCreate, TenantRead, TenantUpdate
from src.services import tenant_service
from src.utils.pagination import PaginationParams, build_page, pagination_params
from src.utils.slug import slugify

router = APIRouter()


@router.post("/", response_model=SuccessResponse[TenantRead])
async def create_tenant(
    data: TenantCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("manage", "tenant")),
):
    slug = data.slug or slugify(data.name)
    if (
        await db.execute(select(Tenant).where(Tenant.slug == slug))
    ).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Slug already in use")

    tenant = Tenant(name=data.name, slug=slug, plan=data.plan)
    db.add(tenant)
    await db.flush()
    await tenant_service.provision_system_roles(db, tenant.id)
    await tenant_service.provision_default_document_series(db, tenant.id)
    await db.refresh(tenant)
    return SuccessResponse(
        data=TenantRead.model_validate(tenant), message="Tenant created"
    )


@router.get("/")
async def list_tenants(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("manage", "tenant")),
    params: PaginationParams = Depends(pagination_params),
):
    stmt = select(Tenant)
    sort_col = getattr(Tenant, params.sort_by, Tenant.created_at)
    stmt = stmt.order_by(
        sort_col.desc() if params.sort_order == "desc" else sort_col.asc()
    )
    total = (
        await db.execute(select(func.count()).select_from(Tenant))
    ).scalar_one()
    rows = (
        await db.execute(stmt.offset(params.offset).limit(params.limit))
    ).scalars().all()
    items = [TenantRead.model_validate(t) for t in rows]
    return build_page(items, total, params)


@router.get("/{tenant_id}", response_model=SuccessResponse[TenantRead])
async def get_tenant(
    tenant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("manage", "tenant")),
):
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found")
    return SuccessResponse(data=TenantRead.model_validate(tenant), message="Tenant")


@router.patch("/{tenant_id}", response_model=SuccessResponse[TenantRead])
async def update_tenant(
    tenant_id: uuid.UUID,
    data: TenantUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("manage", "tenant")),
):
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(tenant, key, value)
    await db.flush()
    await db.refresh(tenant)
    return SuccessResponse(
        data=TenantRead.model_validate(tenant), message="Tenant updated"
    )


@router.delete("/{tenant_id}", response_model=MessageResponse)
async def deactivate_tenant(
    tenant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("manage", "tenant")),
):
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        raise HTTPException(status_code=404, detail="Tenant not found")
    tenant.is_active = False
    await db.flush()
    return MessageResponse(message="Tenant deactivated")
