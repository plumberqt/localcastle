import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import desc

from app.database import SessionLocal
from app.models import Creator, SyncLog
from app.services.scraper import (
    persist_creator_scrape,
    random_inter_profile_delay,
    scrape_creator_reels_sync,
)
from app.services.app_settings import get_posts_per_creator

logger = logging.getLogger(__name__)


class SyncManager:
    def __init__(self) -> None:
        self.scheduler = AsyncIOScheduler(timezone="UTC")
        self._lock = asyncio.Lock()
        self.is_syncing: bool = False
        self.current_creator: Optional[str] = None
        self.completed_creators: int = 0
        self.total_creators: int = 0
        self.reels_updated: int = 0
        self.status_message: str = "Idle"

    def start(self) -> None:
        if not self.scheduler.running:
            self.scheduler.add_job(
                self.run_scheduled_sync,
                trigger="interval",
                hours=24,
                id="daily_creator_sync",
                replace_existing=True,
                max_instances=1,
            )

            # Startup check: if PC was off and >24h passed since last sync, trigger 1 min after startup
            if self._should_trigger_startup_sync():
                run_at = datetime.now(timezone.utc) + timedelta(minutes=1)
                self.scheduler.add_job(
                    self.run_startup_sync,
                    trigger="date",
                    run_date=run_at,
                    id="startup_catchup_sync",
                    replace_existing=True,
                )
                logger.info("Scheduled startup catch-up sync at %s (>24h since last sync).", run_at.isoformat())

            self.scheduler.start()
            logger.info("APScheduler started (24h recurring sync enabled).")

    def shutdown(self) -> None:
        if self.scheduler.running:
            self.scheduler.shutdown(wait=False)

    def _should_trigger_startup_sync(self) -> bool:
        db = SessionLocal()
        try:
            creator_count = db.query(Creator).count()
            if creator_count == 0:
                return False

            last_log = (
                db.query(SyncLog)
                .filter(SyncLog.status.in_(["completed", "partial"]))
                .order_by(desc(SyncLog.finished_at))
                .first()
            )
            if not last_log or not last_log.finished_at:
                # Check if any creator was ever synced
                latest_creator = (
                    db.query(Creator)
                    .filter(Creator.last_synced_at.isnot(None))
                    .order_by(desc(Creator.last_synced_at))
                    .first()
                )
                if not latest_creator:
                    return True
                last_time = latest_creator.last_synced_at
            else:
                last_time = last_log.finished_at

            if last_time.tzinfo is None:
                last_time = last_time.replace(tzinfo=timezone.utc)

            elapsed = datetime.now(timezone.utc) - last_time
            return elapsed > timedelta(hours=24)
        finally:
            db.close()

    def get_next_scheduled_run(self) -> Optional[datetime]:
        job = self.scheduler.get_job("startup_catchup_sync") or self.scheduler.get_job("daily_creator_sync")
        if job and job.next_run_time:
            return job.next_run_time
        return None

    async def run_scheduled_sync(self) -> None:
        await self.sync_all(trigger_type="scheduled")

    async def run_startup_sync(self) -> None:
        await self.sync_all(trigger_type="startup")

    async def sync_single_creator(self, creator_id: int, trigger_type: str = "single") -> bool:
        if self._lock.locked():
            return False
        async with self._lock:
            return await self._execute_sync(creator_ids=[creator_id], trigger_type=trigger_type)

    async def sync_all(self, trigger_type: str = "manual") -> bool:
        if self._lock.locked():
            return False
        async with self._lock:
            return await self._execute_sync(creator_ids=None, trigger_type=trigger_type)

    async def _execute_sync(self, creator_ids: Optional[List[int]], trigger_type: str) -> bool:
        db = SessionLocal()
        sync_log = SyncLog(
            started_at=datetime.now(timezone.utc),
            trigger_type=trigger_type,
            status="running",
        )
        db.add(sync_log)
        db.commit()
        db.refresh(sync_log)

        self.is_syncing = True
        self.completed_creators = 0
        self.reels_updated = 0
        self.current_creator = None
        self.status_message = "Preparing sync..."

        errors: List[str] = []
        total_viral = 0

        try:
            query = db.query(Creator)
            if creator_ids is not None:
                query = query.filter(Creator.id.in_(creator_ids))
            creators = query.order_by(Creator.id.asc()).all()

            self.total_creators = len(creators)
            if not creators:
                self.status_message = "No tracked creators to sync."
                sync_log.status = "completed"
                sync_log.finished_at = datetime.now(timezone.utc)
                db.commit()
                return True

            for idx, creator in enumerate(creators):
                self.current_creator = creator.username
                fetch_limit = creator.posts_limit or get_posts_per_creator()
                self.status_message = f"Scraping @{creator.username} ({idx + 1}/{len(creators)}, up to {fetch_limit} posts)..."

                try:
                    profile_meta, scraped_reels = await asyncio.to_thread(
                        scrape_creator_reels_sync, creator.username, fetch_limit
                    )
                    updated_count, viral_count = persist_creator_scrape(
                        db, creator, profile_meta, scraped_reels
                    )
                    self.reels_updated += updated_count
                    total_viral += viral_count
                except Exception as exc:
                    err_msg = f"@{creator.username}: {exc}"
                    logger.error("Failed syncing %s", err_msg)
                    errors.append(err_msg)

                self.completed_creators = idx + 1

                # Randomized 8–15s anti-block delay between profiles
                if idx < len(creators) - 1:
                    self.status_message = f"Cooling down (8–15s) after @{creator.username}..."
                    await asyncio.to_thread(random_inter_profile_delay)

            sync_log.creators_processed = self.completed_creators
            sync_log.reels_updated = self.reels_updated
            sync_log.viral_found = total_viral
            sync_log.finished_at = datetime.now(timezone.utc)

            if errors and self.reels_updated == 0:
                sync_log.status = "failed"
                sync_log.error_message = " | ".join(errors)
                self.status_message = f"Sync failed: {errors[0]}"
            elif errors:
                sync_log.status = "partial"
                sync_log.error_message = " | ".join(errors)
                self.status_message = f"Completed with {len(errors)} warning(s). Updated {self.reels_updated} reels."
            else:
                sync_log.status = "completed"
                self.status_message = f"Sync complete! Updated {self.reels_updated} reels."

            db.commit()
            return True
        except Exception as exc:
            logger.exception("Fatal sync error: %s", exc)
            sync_log.status = "failed"
            sync_log.error_message = str(exc)
            sync_log.finished_at = datetime.now(timezone.utc)
            db.commit()
            self.status_message = f"Sync error: {exc}"
            return False
        finally:
            self.is_syncing = False
            self.current_creator = None
            db.close()


sync_manager = SyncManager()
