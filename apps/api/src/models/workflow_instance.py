import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.core.database import Base
from src.models.base import SoftDeleteMixin, TimestampMixin, uuid_pk
from src.models.enums import WorkflowInstanceStatus

if TYPE_CHECKING:
    from src.models.approval_task import ApprovalTask
    from src.models.workflow_definition import WorkflowDefinition


class WorkflowInstance(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "workflow_instances"

    id: Mapped[uuid.UUID] = uuid_pk()
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), index=True, nullable=False
    )
    definition_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("workflow_definitions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    definition_snapshot: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    entity_type: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    entity_id: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    status: Mapped[WorkflowInstanceStatus] = mapped_column(
        Enum(WorkflowInstanceStatus, name="workflow_instance_status"),
        default=WorkflowInstanceStatus.PENDING,
        index=True,
        nullable=False,
    )
    current_step_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    initiated_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    definition: Mapped["WorkflowDefinition"] = relationship(
        "WorkflowDefinition", back_populates="instances"
    )
    tasks: Mapped[list["ApprovalTask"]] = relationship(
        "ApprovalTask", back_populates="instance", cascade="all, delete-orphan"
    )
