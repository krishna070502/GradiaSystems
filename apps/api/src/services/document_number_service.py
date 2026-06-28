import uuid

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.document_number import DocumentNumber
from src.utils.doc_numbering import format_document_number


async def get_next_number(
    db: AsyncSession, tenant_id: uuid.UUID, prefix: str
) -> dict:
    """Atomically increment and return the next number for a series.

    Uses SELECT ... FOR UPDATE to serialize concurrent callers.
    """
    result = await db.execute(
        select(DocumentNumber)
        .where(
            DocumentNumber.tenant_id == tenant_id,
            DocumentNumber.prefix == prefix,
        )
        .with_for_update()
    )
    series = result.scalar_one_or_none()
    if series is None:
        raise HTTPException(
            status_code=404, detail=f"Document series '{prefix}' not found"
        )

    series.last_number += 1
    number = series.last_number
    await db.flush()

    formatted = format_document_number(series.format_pattern, prefix, number)
    return {"prefix": prefix, "number": number, "formatted": formatted}
