import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from src.schemas.common import ORMModel


class DocumentNumberRead(ORMModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    prefix: str
    last_number: int
    format_pattern: str
    created_at: datetime


class DocumentNumberCreate(BaseModel):
    prefix: str = Field(min_length=1, max_length=32)
    format_pattern: str = Field(default="{PREFIX}-{YEAR}-{NUM:04d}", max_length=120)


class NextNumberResponse(BaseModel):
    prefix: str
    number: int
    formatted: str
