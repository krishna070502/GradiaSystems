import uuid

from jose import JWTError
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from src.core.security import decode_token

# Paths that never require a tenant context.
TENANT_EXEMPT_PREFIXES = (
    "/health",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/api/v1/auth",
    "/api/v1/tenants",  # SUPER_ADMIN cross-tenant management
)

MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

ACTION_BY_METHOD = {
    "POST": "CREATE",
    "PUT": "UPDATE",
    "PATCH": "UPDATE",
    "DELETE": "DELETE",
}


class CorrelationIDMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        request.state.request_id = request_id
        response: Response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response


class TenantMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Never block CORS preflight requests (they carry no custom headers).
        if request.method == "OPTIONS":
            return await call_next(request)

        tenant_id = request.headers.get("X-Tenant-ID")
        request.state.tenant_id = tenant_id

        path = request.url.path
        is_exempt = any(path.startswith(p) for p in TENANT_EXEMPT_PREFIXES)

        if not is_exempt and path.startswith("/api/v1") and not tenant_id:
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "message": "Missing X-Tenant-ID header",
                    "detail": "This endpoint is tenant-scoped.",
                },
            )
        return await call_next(request)


class AuditMiddleware(BaseHTTPMiddleware):
    """Writes an audit_logs row for every successful mutating request."""

    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)

        if (
            request.method in MUTATING_METHODS
            and request.url.path.startswith("/api/v1")
            and 200 <= response.status_code < 300
        ):
            await self._write_audit(request, response)

        return response

    async def _write_audit(self, request: Request, response: Response) -> None:
        # Best-effort: never let auditing break the request.
        try:
            user_id, user_email = self._extract_user(request)
            tenant_id = getattr(request.state, "tenant_id", None)
            entity_name, entity_id = self._parse_entity(request.url.path)
            action = ACTION_BY_METHOD.get(request.method, request.method)

            from src.core.database import AsyncSessionLocal
            from src.models.audit_log import AuditLog

            async with AsyncSessionLocal() as session:
                log = AuditLog(
                    tenant_id=uuid.UUID(tenant_id) if tenant_id else None,
                    user_id=uuid.UUID(user_id) if user_id else None,
                    user_email=user_email,
                    action=action,
                    entity_name=entity_name,
                    entity_id=entity_id,
                    ip_address=request.client.host if request.client else None,
                    user_agent=request.headers.get("user-agent"),
                    request_id=getattr(request.state, "request_id", None),
                    new_value=None,
                    old_value=None,
                )
                session.add(log)
                await session.commit()
        except Exception:
            # Audit must not surface errors to the client.
            return

    @staticmethod
    def _extract_user(request: Request):
        auth = request.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None, None
        try:
            payload = decode_token(auth.split(" ", 1)[1])
            return payload.get("sub"), payload.get("email")
        except JWTError:
            return None, None

    @staticmethod
    def _parse_entity(path: str):
        # /api/v1/users/<id>/roles -> entity_name=users, entity_id=<id>
        parts = [p for p in path.split("/") if p]
        if len(parts) < 3:
            return path, None
        rest = parts[2:]  # strip api, v1
        entity_name = rest[0] if rest else "unknown"
        entity_id = None
        if len(rest) >= 2:
            candidate = rest[1]
            try:
                uuid.UUID(candidate)
                entity_id = candidate
            except (ValueError, AttributeError):
                entity_id = None
        return entity_name, entity_id
