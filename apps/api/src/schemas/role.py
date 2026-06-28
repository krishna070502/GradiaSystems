import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from src.schemas.common import ORMModel


class PermissionItem(BaseModel):
    resource: str
    action: str


class RoleRead(ORMModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    description: Optional[str] = None
    is_system: bool
    created_at: datetime


class RoleDetail(RoleRead):
    permissions: list[PermissionItem] = []


class RoleCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=512)


class RoleUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=120)
    description: Optional[str] = Field(default=None, max_length=512)


class PermissionRequest(BaseModel):
    resource: str
    action: str
