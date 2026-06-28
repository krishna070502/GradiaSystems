from src.core.casbin import get_enforcer


async def add_role_for_user(user_id: str, role_name: str, tenant_id: str) -> bool:
    enforcer = await get_enforcer()
    return await enforcer.add_grouping_policy(
        str(user_id), role_name, str(tenant_id)
    )


async def remove_role_for_user(user_id: str, role_name: str, tenant_id: str) -> bool:
    enforcer = await get_enforcer()
    return await enforcer.remove_grouping_policy(
        str(user_id), role_name, str(tenant_id)
    )


async def add_policy(role: str, tenant_id: str, resource: str, action: str) -> bool:
    enforcer = await get_enforcer()
    if enforcer.has_policy(role, str(tenant_id), resource, action):
        return False
    return await enforcer.add_policy(role, str(tenant_id), resource, action)


async def remove_policy(role: str, tenant_id: str, resource: str, action: str) -> bool:
    enforcer = await get_enforcer()
    return await enforcer.remove_policy(role, str(tenant_id), resource, action)


async def get_roles_for_user(user_id: str, tenant_id: str) -> list[str]:
    enforcer = await get_enforcer()
    result = enforcer.get_roles_for_user_in_domain(str(user_id), str(tenant_id))
    # Some casbin versions expose this as a coroutine on AsyncEnforcer.
    if hasattr(result, "__await__"):
        result = await result
    return result


async def get_policies_for_role(role: str, tenant_id: str) -> list[tuple[str, str]]:
    """Return (resource, action) pairs granted to a role within a tenant."""
    enforcer = await get_enforcer()
    policies = enforcer.get_filtered_policy(0, role, str(tenant_id))
    return [(p[2], p[3]) for p in policies if len(p) >= 4]


async def remove_all_policies_for_role(role: str, tenant_id: str) -> None:
    enforcer = await get_enforcer()
    policies = enforcer.get_filtered_policy(0, role, str(tenant_id))
    for p in policies:
        await enforcer.remove_policy(*p)
