import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.core.dependencies import get_current_tenant, require_permission
from src.models.role import Role
from src.models.tenant import Tenant
from src.models.user import User
from src.schemas.common import MessageResponse, SuccessResponse
from src.schemas.role import (
    PermissionItem,
    PermissionRequest,
    RoleCreate,
    RoleDetail,
    RoleRead,
    RoleUpdate,
)
from src.services import casbin_service
from src.utils.pagination import PaginationParams, build_page, pagination_params

router = APIRouter()


async def _get_role(db: AsyncSession, tenant: Tenant, role_id: uuid.UUID) -> Role:
    role = (
        await db.execute(
            select(Role).where(Role.id == role_id, Role.tenant_id == tenant.id)
        )
    ).scalar_one_or_none()
    if role is None:
        raise HTTPException(status_code=404, detail="Role not found")
    return role


@router.post("/", response_model=SuccessResponse[RoleRead])
async def create_role(
    data: RoleCreate,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("create", "role")),
):
    exists = (
        await db.execute(
            select(Role).where(Role.tenant_id == tenant.id, Role.name == data.name)
        )
    ).scalar_one_or_none()
    if exists:
        raise HTTPException(status_code=409, detail="Role name already exists")
    role = Role(
        tenant_id=tenant.id,
        name=data.name,
        description=data.description,
        is_system=False,
    )
    db.add(role)
    await db.flush()
    await db.refresh(role)
    return SuccessResponse(data=RoleRead.model_validate(role), message="Role created")


@router.get("/")
async def list_roles(
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "role")),
    params: PaginationParams = Depends(pagination_params),
):
    stmt = select(Role).where(Role.tenant_id == tenant.id)
    sort_col = getattr(Role, params.sort_by, Role.created_at)
    stmt = stmt.order_by(
        sort_col.desc() if params.sort_order == "desc" else sort_col.asc()
    )
    total = (
        await db.execute(
            select(func.count()).select_from(
                select(Role).where(Role.tenant_id == tenant.id).subquery()
            )
        )
    ).scalar_one()
    rows = (
        await db.execute(stmt.offset(params.offset).limit(params.limit))
    ).scalars().all()
    items = [RoleRead.model_validate(r) for r in rows]
    return build_page(items, total, params)


@router.get("/{role_id}", response_model=SuccessResponse[RoleDetail])
async def get_role(
    role_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "role")),
):
    role = await _get_role(db, tenant, role_id)
    perms = await casbin_service.get_policies_for_role(role.name, str(tenant.id))
    detail = RoleDetail.model_validate(role)
    detail.permissions = [
        PermissionItem(resource=res, action=act) for res, act in perms
    ]
    return SuccessResponse(data=detail, message="Role")


@router.patch("/{role_id}", response_model=SuccessResponse[RoleRead])
async def update_role(
    role_id: uuid.UUID,
    data: RoleUpdate,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "role")),
):
    role = await _get_role(db, tenant, role_id)
    if role.is_system and data.name and data.name != role.name:
        raise HTTPException(status_code=400, detail="Cannot rename a system role")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(role, key, value)
    await db.flush()
    await db.refresh(role)
    return SuccessResponse(data=RoleRead.model_validate(role), message="Role updated")


@router.delete("/{role_id}", response_model=MessageResponse)
async def delete_role(
    role_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("delete", "role")),
):
    role = await _get_role(db, tenant, role_id)
    if role.is_system:
        raise HTTPException(status_code=400, detail="Cannot delete a system role")
    await casbin_service.remove_all_policies_for_role(role.name, str(tenant.id))
    await db.delete(role)
    await db.flush()
    return MessageResponse(message="Role deleted")


@router.post("/{role_id}/permissions", response_model=SuccessResponse[RoleDetail])
async def add_permission(
    role_id: uuid.UUID,
    body: PermissionRequest,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "role")),
):
    role = await _get_role(db, tenant, role_id)
    await casbin_service.add_policy(
        role.name, str(tenant.id), body.resource, body.action
    )
    perms = await casbin_service.get_policies_for_role(role.name, str(tenant.id))
    detail = RoleDetail.model_validate(role)
    detail.permissions = [
        PermissionItem(resource=res, action=act) for res, act in perms
    ]
    return SuccessResponse(data=detail, message="Permission added")


@router.delete("/{role_id}/permissions", response_model=SuccessResponse[RoleDetail])
async def remove_permission(
    role_id: uuid.UUID,
    body: PermissionRequest,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "role")),
):
    role = await _get_role(db, tenant, role_id)
    await casbin_service.remove_policy(
        role.name, str(tenant.id), body.resource, body.action
    )
    perms = await casbin_service.get_policies_for_role(role.name, str(tenant.id))
    detail = RoleDetail.model_validate(role)
    detail.permissions = [
        PermissionItem(resource=res, action=act) for res, act in perms
    ]
    return SuccessResponse(data=detail, message="Permission removed")
