from math import ceil
from typing import Generic, Sequence, TypeVar

from fastapi import Query
from pydantic import BaseModel
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

T = TypeVar("T")


class PaginationParams(BaseModel):
    page: int = 1
    limit: int = 20
    sort_by: str = "created_at"
    sort_order: str = "desc"

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.limit


def pagination_params(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    sort_by: str = Query("created_at"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
) -> PaginationParams:
    return PaginationParams(
        page=page, limit=limit, sort_by=sort_by, sort_order=sort_order
    )


class Page(BaseModel, Generic[T]):
    items: Sequence[T]
    total: int
    page: int
    limit: int
    total_pages: int


async def paginate(
    db: AsyncSession,
    stmt: Select,
    params: PaginationParams,
    model=None,
) -> tuple[Sequence, int]:
    """Apply sorting + pagination to a SELECT statement. Returns (rows, total)."""
    count_stmt = select(func.count()).select_from(stmt.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    if model is not None:
        sort_col = getattr(model, params.sort_by, None)
        if sort_col is not None:
            stmt = stmt.order_by(
                sort_col.desc() if params.sort_order == "desc" else sort_col.asc()
            )

    stmt = stmt.offset(params.offset).limit(params.limit)
    rows = (await db.execute(stmt)).scalars().all()
    return rows, total


def build_page(items, total: int, params: PaginationParams) -> dict:
    return {
        "success": True,
        "data": items,
        "total": total,
        "page": params.page,
        "limit": params.limit,
        "total_pages": ceil(total / params.limit) if params.limit else 0,
    }
