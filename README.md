# GradiaSystems

**A production-ready, multi-tenant Enterprise ERP boilerplate** with authentication, RBAC (Casbin), an append-only audit trail, file storage, atomic document numbering, and a **visual drag-and-drop workflow builder** powered by React Flow.

GradiaSystems is the foundation for building real ERP products — the first app built on it is a retail chicken-center ERP chain. It ships the cross-cutting concerns (auth, tenancy, permissions, audit, workflows, files) so you can focus on domain modules.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend framework | FastAPI (Python 3.12) |
| ORM / DB | SQLAlchemy 2.0 (async) + PostgreSQL 16 |
| Migrations | Alembic (async) |
| Validation | Pydantic v2 / pydantic-settings |
| Auth | JWT (python-jose) + Argon2 (passlib) |
| Authorization | Casbin + async SQLAlchemy adapter (RBAC with tenant scope) |
| Background jobs | Celery + Redis |
| Object storage | MinIO (S3-compatible, via boto3) |
| Email | SMTP (smtplib) |
| Workflow state machine | `transitions` |
| Frontend | Next.js 16 (App Router) + React 19 + TypeScript |
| UI | shadcn/ui + Tailwind CSS v4 |
| Data fetching | TanStack Query |
| State | Zustand |
| Workflow canvas | React Flow v12 (`@xyflow/react`) + ELK.js auto-layout |
| Charts | Recharts |
| Package managers | `uv` (Python), `pnpm` (Node) |

---

## Architecture

```
gradia-systems/
├── apps/
│   ├── api/                 # FastAPI backend
│   │   ├── src/
│   │   │   ├── core/        # config, db, security, casbin, middleware, deps, celery
│   │   │   ├── models/      # SQLAlchemy ORM models
│   │   │   ├── schemas/     # Pydantic request/response models
│   │   │   ├── routers/     # one router per domain (/api/v1/*)
│   │   │   ├── services/    # business logic
│   │   │   ├── tasks/       # Celery tasks (notifications, audit)
│   │   │   └── utils/       # pagination, slug, doc numbering, email
│   │   ├── alembic/         # async migrations
│   │   └── seed.py          # idempotent seed
│   └── web/                 # Next.js frontend
│       └── src/
│           ├── app/         # (auth) + (dashboard) route groups
│           ├── components/  # layout, shared, ui, workflow builder
│           ├── lib/         # api client, types, formatting, nav
│           ├── hooks/       # data hooks
│           └── stores/      # Zustand (auth, ui, workflow builder)
├── docker-compose.yml       # postgres, redis, minio
└── README.md
```

**Request flow:** Every request passes through `CorrelationIDMiddleware` (adds `X-Request-ID`), `TenantMiddleware` (requires `X-Tenant-ID` for tenant-scoped routes), and `AuditMiddleware` (writes an append-only `audit_logs` row for every successful mutating request). Authorization is enforced per-endpoint via the `require_permission(action, resource)` dependency, which calls the Casbin enforcer.

---

## Quick Start

> Prerequisites: Docker, [`uv`](https://docs.astral.sh/uv/), Node 20+, and `pnpm`.

```bash
# 1. Start infrastructure (Postgres on :5433, Redis :6379, MinIO :9000/:9001)
docker compose up -d

# 2. Backend: install deps, configure, migrate, seed
cd apps/api && cp .env.example .env && uv sync
uv run alembic upgrade head
uv run python seed.py

# 3. Run the API
uv run uvicorn src.main:app --reload --port 8000

# 4. Frontend (new terminal)
cd apps/web && cp .env.example .env.local && pnpm install
pnpm dev
```

Then open **http://localhost:3000** and sign in with the seeded super admin:

```
Email:    admin@gradia.dev
Password: Admin@123456!
```

> **Note on Postgres port:** the compose file maps Postgres to host port **5433** (not 5432) to avoid clashing with a locally-installed Postgres. The `DATABASE_URL` in `.env.example` already reflects this.

Optional — run the Celery worker for emails/notifications:

```bash
cd apps/api && uv run celery -A src.core.celery_app.celery_app worker --loglevel=info
```

API docs (Swagger): **http://localhost:8000/docs** · MinIO console: **http://localhost:9001** (`minioadmin` / `minioadmin`).

---

## Modules

### Auth (`/api/v1/auth`)
Register (creates a tenant + admin user), login, refresh-token rotation (refresh token in an httpOnly cookie, access token in memory), logout, forgot/reset password (email via Celery), and `GET /me`.

### Users (`/api/v1/users`)
Paginated, filterable user list; update; soft-delete; role assignment/removal (kept in sync with Casbin); deactivate.

### Tenants (`/api/v1/tenants`)
SUPER_ADMIN-only cross-tenant management. Creating a tenant provisions its 5 system roles, Casbin policies, and default document-number series.

### RBAC / Casbin
RBAC with a tenant domain (`sub, tenant, obj, act`). The matcher also honors `*` resources/tenants and treats `manage` as a superset action. Policies live in PostgreSQL via the async adapter. Default policy matrix:

| Role | Capability |
|------|-----------|
| SUPER_ADMIN | `*` `manage` (everything, all tenants) |
| ADMIN | full users/roles/workflow-definitions; read/update instances & tasks; read audit; files; document numbers |
| MANAGER | read/update users; read definitions/instances; read/update tasks; create/read files |
| STAFF | read/update approval tasks; create/read files |
| VIEWER | `*` `read` |

### Audit (`/api/v1/audit`)
Append-only audit log (a Postgres trigger blocks `UPDATE`/`DELETE`). Filter by entity, user, action and date range; view the full history of any record.

### Workflows (`/api/v1/workflows`) — with the **Visual Builder**
Create workflow **definitions** (the React Flow diagram is stored in `flow_json`; an ordered `steps` array is extracted for execution), **trigger instances** for entities, and act on **approval tasks**. Instance status is driven by a `transitions` state machine: `PENDING → IN_PROGRESS → APPROVED | REJECTED | CANCELLED`. Any rejection short-circuits the instance.

### Files (`/api/v1/files`)
Upload to MinIO, list, generate 1-hour presigned download URLs, and soft-delete (also removes the object).

### Document Numbers (`/api/v1/document-numbers`)
Per-tenant sequential series (INV, PO, GRN…). `POST /{prefix}/next` is atomic — it uses `SELECT … FOR UPDATE` so concurrent callers never collide. Patterns support `{PREFIX}`, `{YEAR}`, `{YY}`, `{MONTH}`, `{NUM:04d}`.

---

## Visual Workflow Builder

Open **Workflows → Definitions → New workflow**. Drag nodes from the left palette onto the canvas, connect them, click a node to configure it in the right panel, then **Validate** and **Save**.

**Node types:**

| Node | Color | Purpose |
|------|-------|---------|
| ▶ Start Trigger | green | Entry point; pick the trigger entity (Invoice, PurchaseOrder…). One per workflow. Source handle only. |
| ✓ Approval Step | blue | An approval; assign to a Role / specific User / Department, set a due date and "require all". |
| ◇ Condition | orange | Branch on an expression with true/false paths (two source handles). |
| 🔔 Notification | purple | Send Email / SMS / WhatsApp with a message template. |
| ■ End Node | red | Terminal; outcome Approved / Rejected / Cancelled. Target handle only. |

**Canvas features:** dotted background, controls, minimap, multi-select (Shift+click), delete (Delete/Backspace), connection validation (a Trigger only connects to Approval/Condition; End nodes never have outgoing edges), and **Auto-layout** (ELK.js top-to-bottom arrangement). Saving serializes the full React Flow state to `flow_json` and the parsed approval order to `steps`.

**Instance viewer:** open any instance to see the same diagram read-only — the current step glows blue, approved steps are green, rejected steps red, and pending steps grey; hovering a step shows the decision, comment and timestamp.

---

## Environment Variables

### `apps/api/.env`
| Variable | Default | Notes |
|----------|---------|-------|
| `DATABASE_URL` | `postgresql+asyncpg://gradia:gradia_secret@localhost:5433/gradia_dev` | async driver |
| `REDIS_URL` | `redis://localhost:6379/0` | Celery broker/backend |
| `SECRET_KEY` | — | **change in production** |
| `ACCESS_TOKEN_EXPIRE_MINUTES` / `REFRESH_TOKEN_EXPIRE_DAYS` | `15` / `7` | |
| `MINIO_ENDPOINT` / `MINIO_PORT` / `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` / `MINIO_BUCKET` | localhost:9000 / minioadmin | |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | — | email |
| `FRONTEND_URL` | `http://localhost:3000` | CORS + email links |
| `ENVIRONMENT` | `development` | |

### `apps/web/.env.local`
| Variable | Default |
|----------|---------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` |
| `NEXT_PUBLIC_APP_NAME` | `GradiaSystems` |

---

## Contributing

1. Backend changes: edit models → `uv run alembic revision --autogenerate -m "msg"` → review the migration → `uv run alembic upgrade head`.
2. Keep services async end-to-end; never mix sync DB calls into request handlers.
3. Endpoints return the standard envelope (`{ success, data, message }` or the paginated variant) and are guarded with `require_permission`.
4. Frontend: TypeScript strict, typed API responses, server state in TanStack Query, UI state in Zustand. Run `pnpm exec tsc --noEmit` and `pnpm build` before pushing.
5. Do not add manual audit calls — `AuditMiddleware` records all mutations automatically.

---

Built by Gopal. Licensed for internal/boilerplate use.
