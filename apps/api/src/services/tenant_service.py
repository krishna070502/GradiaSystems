import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.document_number import DocumentNumber
from src.models.role import Role
from src.services import casbin_service
from src.services.policy_seed import (
    ROLE_DESCRIPTIONS,
    ROLE_POLICIES,
    ROLES,
)

DEFAULT_DOC_SERIES = [
    ("INV", "{PREFIX}-{YEAR}-{NUM:04d}"),
    ("PO", "{PREFIX}-{YEAR}-{NUM:04d}"),
    ("GRN", "{PREFIX}-{YEAR}-{NUM:04d}"),
]


async def provision_system_roles(db: AsyncSession, tenant_id: uuid.UUID) -> dict[str, Role]:
    """Create the 5 system roles for a tenant and seed Casbin policies. Idempotent."""
    existing = await db.execute(select(Role).where(Role.tenant_id == tenant_id))
    by_name = {r.name: r for r in existing.scalars().all()}

    created: dict[str, Role] = {}
    for role_name in ROLES:
        role = by_name.get(role_name)
        if role is None:
            role = Role(
                tenant_id=tenant_id,
                name=role_name,
                description=ROLE_DESCRIPTIONS.get(role_name),
                is_system=True,
            )
            db.add(role)
        created[role_name] = role
    await db.flush()

    # Seed Casbin policies (idempotent via has_policy check inside add_policy).
    for role_name, perms in ROLE_POLICIES.items():
        for resource, action in perms:
            await casbin_service.add_policy(
                role_name, str(tenant_id), resource, action
            )

    return created


async def provision_default_document_series(
    db: AsyncSession, tenant_id: uuid.UUID
) -> None:
    existing = await db.execute(
        select(DocumentNumber.prefix).where(DocumentNumber.tenant_id == tenant_id)
    )
    have = set(existing.scalars().all())
    for prefix, pattern in DEFAULT_DOC_SERIES:
        if prefix not in have:
            db.add(
                DocumentNumber(
                    tenant_id=tenant_id,
                    prefix=prefix,
                    format_pattern=pattern,
                    last_number=0,
                )
            )
    await db.flush()
