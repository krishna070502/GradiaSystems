import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel

from src.schemas.common import ORMModel


class FileRead(ORMModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    uploaded_by: Optional[uuid.UUID] = None
    original_name: str
    storage_key: str
    mime_type: str
    file_size: int
    entity_type: Optional[str] = None
    entity_id: Optional[str] = None
    created_at: datetime


class FileWithUrl(FileRead):
    url: str


class PresignedUrlResponse(BaseModel):
    url: str
    expires_in: int
