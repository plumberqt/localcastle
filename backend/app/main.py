import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.config import BACKEND_PORT, FRONTEND_PORT, THUMBNAILS_DIR, ensure_data_dirs, get_local_ip
from app.database import get_db, init_db
from app.models import Creator, Reel, SavedScript, SyncLog
from app.routers import analytics, creators, reels, scripts, settings, sync
from app.schemas import DashboardStats
from app.services.scheduler import sync_manager

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_data_dirs()
    init_db()
    sync_manager.start()
    local_ip = get_local_ip()
    logger.info("Sandcastle Local Backend ready at http://0.0.0.0:%s (LAN: http://%s:%s)", BACKEND_PORT, local_ip, BACKEND_PORT)
    try:
        yield
    finally:
        sync_manager.shutdown()


ensure_data_dirs()

app = FastAPI(
    title="Sandcastle Local API",
    description="Local-first Instagram Creator & Viral Reel Intelligence Engine",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/thumbnails", StaticFiles(directory=str(THUMBNAILS_DIR)), name="thumbnails")

app.include_router(creators.router)
app.include_router(reels.router)
app.include_router(scripts.router)
app.include_router(sync.router)
app.include_router(settings.router)
app.include_router(analytics.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "local_ip": get_local_ip()}


@app.get("/api/stats", response_model=DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db)):
    total_creators = db.query(func.count(Creator.id)).scalar() or 0
    total_reels = db.query(func.count(Reel.id)).scalar() or 0
    viral_outliers = (
        db.query(func.count(Reel.id)).filter(Reel.outlier_score >= 2.0).scalar() or 0
    )
    trending_reels = (
        db.query(func.count(Reel.id))
        .filter(Reel.outlier_score >= 1.5, Reel.outlier_score < 2.0)
        .scalar()
        or 0
    )
    bookmarked_reels = (
        db.query(func.count(Reel.id)).filter(Reel.is_bookmarked.is_(True)).scalar() or 0
    )
    saved_scripts = db.query(func.count(SavedScript.id)).scalar() or 0

    last_log = (
        db.query(SyncLog)
        .filter(SyncLog.status.in_(["completed", "partial"]))
        .order_by(desc(SyncLog.finished_at))
        .first()
    )
    last_sync_at = last_log.finished_at if last_log else None
    if last_sync_at is None:
        latest_creator = (
            db.query(Creator)
            .filter(Creator.last_synced_at.isnot(None))
            .order_by(desc(Creator.last_synced_at))
            .first()
        )
        if latest_creator:
            last_sync_at = latest_creator.last_synced_at

    niche_rows = db.query(Creator.niche).distinct().order_by(Creator.niche.asc()).all()
    niches = [row[0] for row in niche_rows if row[0]]

    local_ip = get_local_ip()
    return DashboardStats(
        total_creators=total_creators,
        total_reels=total_reels,
        viral_outliers=viral_outliers,
        trending_reels=trending_reels,
        bookmarked_reels=bookmarked_reels,
        saved_scripts=saved_scripts,
        last_sync_at=last_sync_at,
        local_ip=local_ip,
        frontend_network_url=f"http://{local_ip}:{FRONTEND_PORT}",
        backend_network_url=f"http://{local_ip}:{BACKEND_PORT}",
        niches=niches,
    )
