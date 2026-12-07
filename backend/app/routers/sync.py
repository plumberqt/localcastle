import asyncio
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import SyncLog
from app.schemas import SyncStatusOut
from app.services.scheduler import sync_manager

router = APIRouter(prefix="/api/sync", tags=["sync"])


@router.post("/all")
async def trigger_sync_all():
    if sync_manager.is_syncing:
        raise HTTPException(status_code=409, detail="Sync is already in progress.")
    asyncio.create_task(sync_manager.sync_all(trigger_type="manual"))
    return {"started": True, "message": "Background sync started."}


@router.get("/status", response_model=SyncStatusOut)
def get_sync_status(db: Session = Depends(get_db)):
    recent_logs = db.query(SyncLog).order_by(desc(SyncLog.started_at)).limit(10).all()
    last_completed = (
        db.query(SyncLog)
        .filter(SyncLog.status.in_(["completed", "partial"]))
        .order_by(desc(SyncLog.finished_at))
        .first()
    )

    return SyncStatusOut(
        is_syncing=sync_manager.is_syncing,
        current_creator=sync_manager.current_creator,
        completed_creators=sync_manager.completed_creators,
        total_creators=sync_manager.total_creators,
        reels_updated=sync_manager.reels_updated,
        status_message=sync_manager.status_message,
        last_sync_at=last_completed.finished_at if last_completed else None,
        next_scheduled_sync_at=sync_manager.get_next_scheduled_run(),
        recent_logs=recent_logs,
    )
