import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field

from src.schemas.common import ORMModel


class RoleBrief(ORMModel):
    id: uuid.UUID
    name: str


class UserRead(ORMModel):
    id: uuid.UUID
    email: EmailStr
    first_name: str
    last_name: str
    avatar_url: Optional[str] = None
    is_active: bool
    is_email_verified: bool
    tenant_id: uuid.UUID
    created_at: datetime
    roles: list[RoleBrief] = []


class UserUpdate(BaseModel):
    first_name: Optional[str] = Field(default=None, max_length=120)
    last_name: Optional[str] = Field(default=None, max_length=120)
    avatar_url: Optional[str] = None
    is_active: Optional[bool] = None


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    first_name: str
    last_name: str


class AssignRoleRequest(BaseModel):
    role_id: uuid.UUID
