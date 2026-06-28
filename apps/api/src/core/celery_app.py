from celery import Celery

from src.core.config import settings

celery_app = Celery(
    "gradia",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["src.tasks.notifications", "src.tasks.audit"],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    broker_connection_retry_on_startup=True,
)
