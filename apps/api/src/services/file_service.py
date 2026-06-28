import uuid
from datetime import datetime, timezone

import boto3
from botocore.client import Config
from botocore.exceptions import ClientError
from fastapi import HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.models.file import File

PRESIGN_EXPIRY = 3600  # 1 hour


def _s3_client():
    return boto3.client(
        "s3",
        endpoint_url=settings.minio_endpoint_url,
        aws_access_key_id=settings.MINIO_ACCESS_KEY,
        aws_secret_access_key=settings.MINIO_SECRET_KEY,
        region_name=settings.MINIO_REGION,
        config=Config(signature_version="s3v4"),
    )


def ensure_bucket() -> None:
    client = _s3_client()
    try:
        client.head_bucket(Bucket=settings.MINIO_BUCKET)
    except ClientError:
        client.create_bucket(Bucket=settings.MINIO_BUCKET)


async def upload_file(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user_id: uuid.UUID,
    upload: UploadFile,
    entity_type: str | None = None,
    entity_id: str | None = None,
) -> dict:
    ensure_bucket()
    client = _s3_client()

    contents = await upload.read()
    storage_key = f"{tenant_id}/{datetime.now(timezone.utc):%Y/%m}/{uuid.uuid4()}-{upload.filename}"

    try:
        client.put_object(
            Bucket=settings.MINIO_BUCKET,
            Key=storage_key,
            Body=contents,
            ContentType=upload.content_type or "application/octet-stream",
        )
    except ClientError as exc:
        raise HTTPException(status_code=502, detail=f"Storage error: {exc}")

    record = File(
        tenant_id=tenant_id,
        uploaded_by=user_id,
        original_name=upload.filename or "file",
        storage_key=storage_key,
        mime_type=upload.content_type or "application/octet-stream",
        file_size=len(contents),
        entity_type=entity_type,
        entity_id=entity_id,
    )
    db.add(record)
    await db.flush()

    url = _presign(storage_key)
    return {"file": record, "url": url}


def _presign(storage_key: str) -> str:
    client = _s3_client()
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.MINIO_BUCKET, "Key": storage_key},
        ExpiresIn=PRESIGN_EXPIRY,
    )


async def get_presigned_url(
    db: AsyncSession, file_id: uuid.UUID, tenant_id: uuid.UUID
) -> dict:
    record = await _get_owned_file(db, file_id, tenant_id)
    return {"url": _presign(record.storage_key), "expires_in": PRESIGN_EXPIRY}


async def delete_file(
    db: AsyncSession, file_id: uuid.UUID, tenant_id: uuid.UUID
) -> None:
    record = await _get_owned_file(db, file_id, tenant_id)
    client = _s3_client()
    try:
        client.delete_object(Bucket=settings.MINIO_BUCKET, Key=record.storage_key)
    except ClientError:
        pass  # Soft-delete the record regardless of remote state.
    record.deleted_at = datetime.now(timezone.utc)
    await db.flush()


async def list_files(
    db: AsyncSession, tenant_id: uuid.UUID, offset: int, limit: int
) -> tuple[list[File], int]:
    from sqlalchemy import func

    base = select(File).where(
        File.tenant_id == tenant_id, File.deleted_at.is_(None)
    )
    total = (
        await db.execute(
            select(func.count()).select_from(base.subquery())
        )
    ).scalar_one()
    rows = (
        await db.execute(
            base.order_by(File.created_at.desc()).offset(offset).limit(limit)
        )
    ).scalars().all()
    return list(rows), total


async def _get_owned_file(
    db: AsyncSession, file_id: uuid.UUID, tenant_id: uuid.UUID
) -> File:
    result = await db.execute(
        select(File).where(
            File.id == file_id,
            File.tenant_id == tenant_id,
            File.deleted_at.is_(None),
        )
    )
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=404, detail="File not found")
    return record
