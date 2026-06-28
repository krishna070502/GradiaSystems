import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from src.models.enums import TenantPlan
from src.schemas.common import ORMModel


class TenantRead(ORMModel):
    id: uuid.UUID
    name: str
    slug: str
    plan: TenantPlan
    is_active: bool
    settings: dict
    created_at: datetime


class TenantCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    slug: Optional[str] = None
    plan: TenantPlan = TenantPlan.FREE


class TenantUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=255)
    plan: Optional[TenantPlan] = None
    is_active: Optional[bool] = None
    settings: Optional[dict] = None
