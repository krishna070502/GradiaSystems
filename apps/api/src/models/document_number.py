import uuid

from sqlalchemy import ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from src.core.database import Base
from src.models.base import TimestampMixin, uuid_pk


class DocumentNumber(Base, TimestampMixin):
    __tablename__ = "document_numbers"
    __table_args__ = (
        UniqueConstraint("tenant_id", "prefix", name="uq_docnum_tenant_prefix"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), index=True, nullable=False
    )
    prefix: Mapped[str] = mapped_column(String(32), nullable=False)
    last_number: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    format_pattern: Mapped[str] = mapped_column(
        String(120), default="{PREFIX}-{YEAR}-{NUM:04d}", nullable=False
    )
