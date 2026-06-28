import os
from typing import Optional

import casbin
from casbin_async_sqlalchemy_adapter import Adapter

from src.core.config import settings

_MODEL_PATH = os.path.join(os.path.dirname(__file__), "rbac_with_tenant.conf")

_enforcer: Optional[casbin.AsyncEnforcer] = None


async def get_enforcer() -> casbin.AsyncEnforcer:
    """Return a cached AsyncEnforcer singleton backed by PostgreSQL."""
    global _enforcer
    if _enforcer is None:
        # The async adapter reuses the app DATABASE_URL (asyncpg driver).
        adapter = Adapter(settings.DATABASE_URL)
        await adapter.create_table()
        enforcer = casbin.AsyncEnforcer(_MODEL_PATH, adapter)
        await enforcer.load_policy()
        _enforcer = enforcer
    return _enforcer


async def reload_policies() -> None:
    enforcer = await get_enforcer()
    await enforcer.load_policy()


async def check_permission(
    user_id: str,
    tenant_id: str,
    action: str,
    resource: str,
    resource_attrs: Optional[dict] = None,
) -> bool:
    """Async Casbin enforcement check.

    `sub` is the user id (string), `tenant` scopes role assignments, `obj` is the
    resource and `act` is the action. resource_attrs is accepted for ABAC-style
    extensions; the default model performs RBAC-with-tenant matching.
    """
    enforcer = await get_enforcer()
    return await _enforce(enforcer, str(user_id), str(tenant_id), resource, action)


async def _enforce(
    enforcer: casbin.AsyncEnforcer,
    sub: str,
    tenant: str,
    obj: str,
    act: str,
) -> bool:
    # casbin's enforce is synchronous on the loaded model/policy.
    return enforcer.enforce(sub, tenant, obj, act)
