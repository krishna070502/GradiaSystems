import asyncio
from collections.abc import Awaitable
from typing import TypeVar

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from src.core.config import settings

T = TypeVar("T")


def run_async(coro: Awaitable[T]) -> T:
    """Run an async coroutine to completion from a synchronous Celery task."""
    return asyncio.run(coro)


async def with_session(func):
    """Open a short-lived async session for a Celery task and commit on success."""
    engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
    maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    try:
        async with maker() as session:
            result = await func(session)
            await session.commit()
            return result
    finally:
        await engine.dispose()
