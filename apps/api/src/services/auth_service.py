import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.core.config import settings
from src.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_reset_token,
    hash_password,
    hash_token,
    verify_password,
)
from src.models.role import Role
from src.models.session import RefreshToken
from src.models.tenant import Tenant
from src.models.user import User
from src.models.user_role import UserRole
from src.schemas.auth import RegisterRequest
from src.services import casbin_service, tenant_service
from src.utils.slug import slugify


async def _load_user_with_roles(db: AsyncSession, user_id: uuid.UUID) -> User:
    result = await db.execute(
        select(User).options(selectinload(User.roles)).where(User.id == user_id)
    )
    return result.scalar_one()


def _token_payload(user: User) -> dict:
    return {
        "sub": str(user.id),
        "email": user.email,
        "tenant_id": str(user.tenant_id),
    }


async def _store_refresh_token(db: AsyncSession, user: User, token: str) -> None:
    expires = datetime.now(timezone.utc) + timedelta(
        days=settings.REFRESH_TOKEN_EXPIRE_DAYS
    )
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(token),
            expires_at=expires,
            is_revoked=False,
        )
    )


async def register(db: AsyncSession, data: RegisterRequest) -> dict:
    existing = await db.execute(select(User).where(User.email == data.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Email already registered")

    # Unique tenant slug
    base_slug = slugify(data.tenant_name)
    slug = base_slug
    n = 1
    while (
        await db.execute(select(Tenant).where(Tenant.slug == slug))
    ).scalar_one_or_none():
        n += 1
        slug = f"{base_slug}-{n}"

    tenant = Tenant(name=data.tenant_name, slug=slug)
    db.add(tenant)
    await db.flush()

    roles = await tenant_service.provision_system_roles(db, tenant.id)
    await tenant_service.provision_default_document_series(db, tenant.id)

    user = User(
        email=data.email,
        first_name=data.first_name,
        last_name=data.last_name,
        password_hash=hash_password(data.password),
        is_active=True,
        is_email_verified=False,
        tenant_id=tenant.id,
    )
    db.add(user)
    await db.flush()

    admin_role = roles["ADMIN"]
    db.add(
        UserRole(
            user_id=user.id,
            role_id=admin_role.id,
            tenant_id=tenant.id,
            assigned_by=user.id,
        )
    )
    await casbin_service.add_role_for_user(str(user.id), "ADMIN", str(tenant.id))
    await db.flush()

    user = await _load_user_with_roles(db, user.id)
    access = create_access_token(_token_payload(user))
    refresh = create_refresh_token(_token_payload(user))
    await _store_refresh_token(db, user, refresh)

    return {
        "access_token": access,
        "refresh_token": refresh,
        "token_type": "bearer",
        "user": user,
        "tenant_id": tenant.id,
    }


async def login(db: AsyncSession, email: str, password: str) -> dict:
    result = await db.execute(
        select(User)
        .options(selectinload(User.roles))
        .where(User.email == email, User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials"
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    access = create_access_token(_token_payload(user))
    refresh = create_refresh_token(_token_payload(user))
    await _store_refresh_token(db, user, refresh)

    return {
        "access_token": access,
        "refresh_token": refresh,
        "token_type": "bearer",
        "user": user,
    }


async def refresh(db: AsyncSession, refresh_token: str) -> dict:
    try:
        payload = decode_token(refresh_token)
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid refresh token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    token_hash = hash_token(refresh_token)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    stored = result.scalar_one_or_none()
    if not stored or stored.is_revoked:
        raise HTTPException(status_code=401, detail="Refresh token revoked")
    if stored.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Refresh token expired")

    user = await _load_user_with_roles(db, uuid.UUID(payload["sub"]))

    # Rotate: revoke old, issue new
    stored.is_revoked = True
    new_access = create_access_token(_token_payload(user))
    new_refresh = create_refresh_token(_token_payload(user))
    await _store_refresh_token(db, user, new_refresh)

    return {
        "access_token": new_access,
        "refresh_token": new_refresh,
        "token_type": "bearer",
        "user": user,
    }


async def logout(db: AsyncSession, refresh_token: str) -> None:
    token_hash = hash_token(refresh_token)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    stored = result.scalar_one_or_none()
    if stored:
        stored.is_revoked = True


async def forgot_password(db: AsyncSession, email: str) -> None:
    """Generate a reset token and queue an email. Always succeeds (no user enumeration)."""
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        return

    raw_token = generate_reset_token()
    # Store hashed reset token as a refresh-token row tagged via short expiry.
    expires = datetime.now(timezone.utc) + timedelta(
        minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES
    )
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash="reset:" + hash_token(raw_token),
            expires_at=expires,
            is_revoked=False,
        )
    )
    await db.flush()

    from src.tasks.notifications import send_password_reset_email

    try:
        send_password_reset_email.delay(user.email, raw_token)
    except Exception:
        # Broker unavailable: do not block the request.
        pass


async def reset_password(db: AsyncSession, token: str, new_password: str) -> None:
    token_hash = "reset:" + hash_token(token)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    stored = result.scalar_one_or_none()
    if not stored or stored.is_revoked:
        raise HTTPException(status_code=400, detail="Invalid or used reset token")
    if stored.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset token expired")

    user = await db.get(User, stored.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.password_hash = hash_password(new_password)
    stored.is_revoked = True
    await db.flush()
