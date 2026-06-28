from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from src.core.casbin import get_enforcer
from src.core.config import settings
from src.core.middleware import (
    AuditMiddleware,
    CorrelationIDMiddleware,
    TenantMiddleware,
)
from src.routers import (
    audit,
    auth,
    document_numbers,
    files,
    roles,
    tenants,
    users,
    workflows,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: warm the Casbin enforcer (creates casbin_rule table if missing).
    try:
        await get_enforcer()
    except Exception as exc:  # pragma: no cover - startup diagnostics
        print(f"[startup] Casbin enforcer init deferred: {exc}")
    yield
    # Shutdown: dispose the DB engine.
    from src.core.database import engine

    await engine.dispose()


app = FastAPI(
    title="GradiaSystems API",
    version="1.0.0",
    description="Enterprise ERP Boilerplate API",
    lifespan=lifespan,
)

# Custom middleware first (these become inner layers)...
app.add_middleware(AuditMiddleware)
app.add_middleware(CorrelationIDMiddleware)
app.add_middleware(TenantMiddleware)

# ...and CORS last so it is the OUTERMOST layer and answers preflight
# OPTIONS requests before tenant/audit logic can reject them.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "message": str(exc.detail), "detail": None},
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
):
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "message": "Validation error",
            "detail": jsonable_encoder(exc.errors()),
        },
    )


app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(users.router, prefix="/api/v1/users", tags=["Users"])
app.include_router(tenants.router, prefix="/api/v1/tenants", tags=["Tenants"])
app.include_router(roles.router, prefix="/api/v1/roles", tags=["Roles"])
app.include_router(audit.router, prefix="/api/v1/audit", tags=["Audit"])
app.include_router(workflows.router, prefix="/api/v1/workflows", tags=["Workflows"])
app.include_router(files.router, prefix="/api/v1/files", tags=["Files"])
app.include_router(
    document_numbers.router,
    prefix="/api/v1/document-numbers",
    tags=["Document Numbers"],
)


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "version": "1.0.0"}
