"""Default Casbin policy matrix per system role (see spec section 2.6)."""

ROLES = ["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF", "VIEWER"]

# role -> list[(resource, action)]
ROLE_POLICIES: dict[str, list[tuple[str, str]]] = {
    "SUPER_ADMIN": [
        ("*", "manage"),
    ],
    "ADMIN": [
        ("user", "create"),
        ("user", "read"),
        ("user", "update"),
        ("user", "delete"),
        ("role", "create"),
        ("role", "read"),
        ("role", "update"),
        ("role", "delete"),
        ("workflow_definition", "create"),
        ("workflow_definition", "read"),
        ("workflow_definition", "update"),
        ("workflow_definition", "delete"),
        ("workflow_instance", "read"),
        ("workflow_instance", "update"),
        ("approval_task", "read"),
        ("approval_task", "update"),
        ("audit_log", "read"),
        ("file", "create"),
        ("file", "read"),
        ("file", "delete"),
        ("document_number", "create"),
        ("document_number", "read"),
        ("document_number", "update"),
    ],
    "MANAGER": [
        ("user", "read"),
        ("user", "update"),
        ("workflow_definition", "read"),
        ("workflow_instance", "read"),
        ("approval_task", "read"),
        ("approval_task", "update"),
        ("file", "create"),
        ("file", "read"),
    ],
    "STAFF": [
        ("approval_task", "read"),
        ("approval_task", "update"),
        ("file", "create"),
        ("file", "read"),
    ],
    "VIEWER": [
        ("*", "read"),
    ],
}

ROLE_DESCRIPTIONS = {
    "SUPER_ADMIN": "Full cross-tenant administrative access.",
    "ADMIN": "Tenant administrator. Manages users, roles and workflows.",
    "MANAGER": "Reviews and approves workflow tasks.",
    "STAFF": "Operational user. Handles assigned approval tasks and files.",
    "VIEWER": "Read-only access across the tenant.",
}
