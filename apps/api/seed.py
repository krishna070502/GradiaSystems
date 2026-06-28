"""Idempotent database seed for GradiaSystems.

Creates the root SUPER_ADMIN tenant + user, seeds system roles and Casbin
policies for every tenant, and provisions default document-number series.

Run with:  uv run python seed.py
"""
import asyncio

from sqlalchemy import select

from src.core.casbin import get_enforcer
from src.core.database import AsyncSessionLocal
from src.core.security import hash_password
from src.models.role import Role
from src.models.tenant import Tenant
from src.models.user import User
from src.models.user_role import UserRole
from src.services import casbin_service, tenant_service

ROOT_TENANT = {"name": "GradiaSystems", "slug": "gradia-root"}
ROOT_ADMIN = {
    "email": "admin@gradia.dev",
    "password": "Admin@123456!",
    "first_name": "Super",
    "last_name": "Admin",
}


async def seed() -> None:
    # Ensure the Casbin enforcer / casbin_rule table exists before seeding policies.
    await get_enforcer()

    async with AsyncSessionLocal() as db:
        # 1. Root tenant -------------------------------------------------------
        tenant = (
            await db.execute(select(Tenant).where(Tenant.slug == ROOT_TENANT["slug"]))
        ).scalar_one_or_none()
        if tenant is None:
            tenant = Tenant(name=ROOT_TENANT["name"], slug=ROOT_TENANT["slug"])
            db.add(tenant)
            await db.flush()
            print(f"  + created root tenant {tenant.slug}")
        else:
            print(f"  = root tenant {tenant.slug} exists")

        # 2/3/4. System roles + Casbin policies + doc series -------------------
        roles = await tenant_service.provision_system_roles(db, tenant.id)
        await tenant_service.provision_default_document_series(db, tenant.id)
        print("  = system roles + policies + document series provisioned")

        # 5. Root SUPER_ADMIN user -------------------------------------------
        user = (
            await db.execute(select(User).where(User.email == ROOT_ADMIN["email"]))
        ).scalar_one_or_none()
        if user is None:
            user = User(
                email=ROOT_ADMIN["email"],
                first_name=ROOT_ADMIN["first_name"],
                last_name=ROOT_ADMIN["last_name"],
                password_hash=hash_password(ROOT_ADMIN["password"]),
                is_active=True,
                is_email_verified=True,
                tenant_id=tenant.id,
            )
            db.add(user)
            await db.flush()
            print(f"  + created admin user {user.email}")
        else:
            print(f"  = admin user {user.email} exists")

        # Assign SUPER_ADMIN role (DB link + Casbin grouping) -----------------
        super_role = roles["SUPER_ADMIN"]
        link = (
            await db.execute(
                select(UserRole).where(
                    UserRole.user_id == user.id, UserRole.role_id == super_role.id
                )
            )
        ).scalar_one_or_none()
        if link is None:
            db.add(
                UserRole(
                    user_id=user.id,
                    role_id=super_role.id,
                    tenant_id=tenant.id,
                    assigned_by=user.id,
                )
            )
            print("  + assigned SUPER_ADMIN role to admin user")
        await casbin_service.add_role_for_user(
            str(user.id), "SUPER_ADMIN", str(tenant.id)
        )

        await db.commit()

    print("\nSeed complete.")
    print(f"  Tenant ID : {tenant.id}")
    print(f"  Login     : {ROOT_ADMIN['email']} / {ROOT_ADMIN['password']}")


if __name__ == "__main__":
    asyncio.run(seed())
