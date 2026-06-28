import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.dependencies import get_current_tenant, require_permission
from src.models.role import Role
from src.models.tenant import Tenant
from src.models.user import User
from src.models.user_role import UserRole
from src.schemas.common import MessageResponse, SuccessResponse
from src.schemas.user import AssignRoleRequest, UserRead, UserUpdate
from src.services import casbin_service
from src.utils.pagination import (
    PaginationParams,
    build_page,
    pagination_params,
)

router = APIRouter()


async def _get_user(db: AsyncSession, tenant: Tenant, user_id: uuid.UUID) -> User:
    result = await db.execute(
        select(User)
        .options(selectinload(User.roles))
        .where(
            User.id == user_id,
            User.tenant_id == tenant.id,
            User.deleted_at.is_(None),
        )
    )
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.get("/")
async def list_users(
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "user")),
    params: PaginationParams = Depends(pagination_params),
    status_active: Optional[bool] = Query(default=None, alias="is_active"),
    role: Optional[str] = Query(default=None),
):
    stmt = (
        select(User)
        .options(selectinload(User.roles))
        .where(User.tenant_id == tenant.id, User.deleted_at.is_(None))
    )
    if status_active is not None:
        stmt = stmt.where(User.is_active == status_active)
    if role:
        stmt = stmt.join(UserRole, UserRole.user_id == User.id).join(
            Role, Role.id == UserRole.role_id
        ).where(Role.name == role)

    sort_col = getattr(User, params.sort_by, User.created_at)
    stmt = stmt.order_by(
        sort_col.desc() if params.sort_order == "desc" else sort_col.asc()
    )

    from sqlalchemy import func

    total = (
        await db.execute(
            select(func.count()).select_from(stmt.order_by(None).subquery())
        )
    ).scalar_one()
    rows = (
        await db.execute(stmt.offset(params.offset).limit(params.limit))
    ).scalars().all()

    items = [UserRead.model_validate(u) for u in rows]
    return build_page(items, total, params)


@router.get("/{user_id}", response_model=SuccessResponse[UserRead])
async def get_user(
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("read", "user")),
):
    user = await _get_user(db, tenant, user_id)
    return SuccessResponse(data=UserRead.model_validate(user), message="User")


@router.patch("/{user_id}", response_model=SuccessResponse[UserRead])
async def update_user(
    user_id: uuid.UUID,
    data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "user")),
):
    user = await _get_user(db, tenant, user_id)
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(user, key, value)
    await db.flush()
    await db.refresh(user, ["roles"])
    return SuccessResponse(data=UserRead.model_validate(user), message="User updated")


@router.delete("/{user_id}", response_model=MessageResponse)
async def delete_user(
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("delete", "user")),
):
    user = await _get_user(db, tenant, user_id)
    user.deleted_at = datetime.now(timezone.utc)
    user.is_active = False
    await db.flush()
    return MessageResponse(message="User deleted")


@router.post("/{user_id}/roles", response_model=SuccessResponse[UserRead])
async def assign_role(
    user_id: uuid.UUID,
    body: AssignRoleRequest,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    actor: User = Depends(require_permission("update", "user")),
):
    user = await _get_user(db, tenant, user_id)
    role = (
        await db.execute(
            select(Role).where(Role.id == body.role_id, Role.tenant_id == tenant.id)
        )
    ).scalar_one_or_none()
    if role is None:
        raise HTTPException(status_code=404, detail="Role not found")

    exists = (
        await db.execute(
            select(UserRole).where(
                UserRole.user_id == user.id, UserRole.role_id == role.id
            )
        )
    ).scalar_one_or_none()
    if not exists:
        db.add(
            UserRole(
                user_id=user.id,
                role_id=role.id,
                tenant_id=tenant.id,
                assigned_by=actor.id,
            )
        )
        await casbin_service.add_role_for_user(
            str(user.id), role.name, str(tenant.id)
        )
    await db.flush()
    await db.refresh(user, ["roles"])
    return SuccessResponse(data=UserRead.model_validate(user), message="Role assigned")


@router.delete("/{user_id}/roles/{role_id}", response_model=SuccessResponse[UserRead])
async def remove_role(
    user_id: uuid.UUID,
    role_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "user")),
):
    user = await _get_user(db, tenant, user_id)
    role = (
        await db.execute(
            select(Role).where(Role.id == role_id, Role.tenant_id == tenant.id)
        )
    ).scalar_one_or_none()
    if role is None:
        raise HTTPException(status_code=404, detail="Role not found")

    link = (
        await db.execute(
            select(UserRole).where(
                UserRole.user_id == user.id, UserRole.role_id == role.id
            )
        )
    ).scalar_one_or_none()
    if link:
        await db.delete(link)
        await casbin_service.remove_role_for_user(
            str(user.id), role.name, str(tenant.id)
        )
    await db.flush()
    await db.refresh(user, ["roles"])
    return SuccessResponse(data=UserRead.model_validate(user), message="Role removed")


@router.post("/{user_id}/deactivate", response_model=MessageResponse)
async def deactivate_user(
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    tenant: Tenant = Depends(get_current_tenant),
    _: User = Depends(require_permission("update", "user")),
):
    user = await _get_user(db, tenant, user_id)
    user.is_active = False
    await db.flush()
    return MessageResponse(message="User deactivated")
