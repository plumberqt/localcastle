import asyncio
import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy import desc, func, or_
from sqlalchemy.orm import Session, joinedload

from app.config import MEDIA_DIR, THUMBNAILS_DIR
from app.database import get_db
from app.models import Creator, MetricSnapshot, Reel
from app.schemas import MediaItemOut, MetricSnapshotOut, ReelOut
from app.services.media_cache import ensure_video_cached_sync

router = APIRouter(prefix="/api", tags=["reels"])


def _parse_media_items(reel: Reel) -> List[MediaItemOut]:
    items: List[MediaItemOut] = []
    if reel.media_items_json:
        try:
            raw = json.loads(reel.media_items_json)
            if isinstance(raw, list):
                for entry in raw:
                    if isinstance(entry, dict):
                        items.append(
                            MediaItemOut(
                                type=entry.get("type", "image"),
                                local_file=entry.get("local_file"),
                                remote_url=entry.get("remote_url"),
                            )
                        )
        except Exception:
            items = []

    if not items and (reel.local_thumbnail or reel.thumbnail_url or reel.video_url):
        items.append(
            MediaItemOut(
                type="video" if (reel.post_type or "REEL") == "REEL" else "image",
                local_file=reel.local_thumbnail,
                remote_url=reel.video_url or reel.thumbnail_url,
            )
        )
    return items


def serialize_reel(reel: Reel) -> ReelOut:
    creator = reel.creator
    return ReelOut(
        id=reel.id,
        creator_id=reel.creator_id,
        creator_removed=creator is None,
        creator_username=creator.username if creator else (reel.archived_username or "unknown"),
        creator_display_name=creator.display_name if creator else None,
        creator_niche=creator.niche if creator else (reel.archived_niche or "General"),
        creator_median_views=creator.median_views if creator else 0.0,
        reel_id=reel.reel_id,
        reel_url=reel.reel_url,
        post_type=reel.post_type or "REEL",
        thumbnail_url=reel.thumbnail_url,
        local_thumbnail=reel.local_thumbnail,
        video_url=reel.video_url,
        media_items=_parse_media_items(reel),
        caption=reel.caption,
        posted_at=reel.posted_at,
        views=reel.views,
        likes=reel.likes,
        comments=reel.comments,
        engagement_rate=reel.engagement_rate,
        outlier_score=reel.outlier_score,
        status=reel.status,
        is_bookmarked=reel.is_bookmarked,
        last_scraped_at=reel.last_scraped_at,
        created_at=reel.created_at,
    )


@router.get("/reels", response_model=List[ReelOut])
def list_reels(
    niche: Optional[str] = Query(default=None),
    creator_id: Optional[int] = Query(default=None),
    post_type: Optional[str] = Query(default="all"),
    status: str = Query(default="all"),
    sort: str = Query(default="outlier_score"),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Reel)
        .outerjoin(Creator, Reel.creator_id == Creator.id)
        .options(joinedload(Reel.creator))
    )

    niche_expr = func.coalesce(Creator.niche, Reel.archived_niche)
    username_expr = func.coalesce(Creator.username, Reel.archived_username)

    if niche and niche.lower() != "all":
        query = query.filter(niche_expr == niche)

    if creator_id is not None:
        query = query.filter(Reel.creator_id == creator_id)

    if post_type and post_type.lower() != "all":
        query = query.filter(Reel.post_type == post_type.upper())

    status_lower = status.lower()
    if status_lower == "viral":
        query = query.filter(Reel.outlier_score >= 2.0)
    elif status_lower == "trending":
        query = query.filter(Reel.outlier_score >= 1.5)
    elif status_lower == "bookmarked":
        query = query.filter(Reel.is_bookmarked.is_(True))

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Reel.caption.ilike(term),
                username_expr.ilike(term),
                niche_expr.ilike(term),
            )
        )

    if sort == "views":
        query = query.order_by(desc(Reel.views), desc(Reel.likes), desc(Reel.outlier_score))
    elif sort == "likes":
        query = query.order_by(desc(Reel.likes), desc(Reel.views))
    elif sort == "comments":
        query = query.order_by(desc(Reel.comments), desc(Reel.likes))
    elif sort == "engagement_rate":
        query = query.order_by(desc(Reel.engagement_rate), desc(Reel.views))
    elif sort == "newest":
        query = query.order_by(desc(Reel.posted_at), desc(Reel.created_at))
    else:
        query = query.order_by(desc(Reel.outlier_score), desc(Reel.views), desc(Reel.likes))

    reels = query.all()
    return [serialize_reel(r) for r in reels]


@router.get("/vault", response_model=List[ReelOut])
def get_saved_vault(
    niche: Optional[str] = Query(default=None),
    post_type: Optional[str] = Query(default="all"),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Reel)
        .outerjoin(Creator, Reel.creator_id == Creator.id)
        .options(joinedload(Reel.creator))
        .filter(Reel.is_bookmarked.is_(True))
    )

    niche_expr = func.coalesce(Creator.niche, Reel.archived_niche)
    username_expr = func.coalesce(Creator.username, Reel.archived_username)

    if niche and niche.lower() != "all":
        query = query.filter(niche_expr == niche)

    if post_type and post_type.lower() != "all":
        query = query.filter(Reel.post_type == post_type.upper())

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Reel.caption.ilike(term),
                username_expr.ilike(term),
                niche_expr.ilike(term),
            )
        )

    reels = query.order_by(desc(Reel.outlier_score), desc(Reel.views)).all()
    return [serialize_reel(r) for r in reels]


@router.post("/reels/{reel_db_id}/bookmark", response_model=ReelOut)
def toggle_bookmark(reel_db_id: int, db: Session = Depends(get_db)):
    reel = (
        db.query(Reel)
        .options(joinedload(Reel.creator))
        .filter(Reel.id == reel_db_id)
        .first()
    )
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found.")

    reel.is_bookmarked = not reel.is_bookmarked
    db.commit()
    db.refresh(reel)
    return serialize_reel(reel)


@router.delete("/reels/{reel_db_id}")
def delete_reel(reel_db_id: int, db: Session = Depends(get_db)):
    reel = db.query(Reel).filter(Reel.id == reel_db_id).first()
    if not reel:
        raise HTTPException(status_code=404, detail="Post not found.")

    for pattern_dir, pattern in (
        (THUMBNAILS_DIR, f"{reel.reel_id}.jpg"),
        (THUMBNAILS_DIR, f"{reel.reel_id}_slide_*.jpg"),
        (MEDIA_DIR, f"{reel.reel_id}*.mp4"),
    ):
        for p in pattern_dir.glob(pattern):
            p.unlink(missing_ok=True)

    db.delete(reel)
    db.commit()
    return {"deleted": True, "id": reel_db_id}


@router.get("/reels/{reel_db_id}/snapshots", response_model=List[MetricSnapshotOut])
def get_reel_snapshots(reel_db_id: int, db: Session = Depends(get_db)):
    reel = db.query(Reel).filter(Reel.id == reel_db_id).first()
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found.")
    snaps = (
        db.query(MetricSnapshot)
        .filter(MetricSnapshot.reel_db_id == reel_db_id)
        .order_by(MetricSnapshot.recorded_at.asc())
        .all()
    )
    return snaps


@router.get("/reels/{reel_db_id}/video")
async def stream_reel_video(
    reel_db_id: int,
    slide: Optional[int] = Query(default=None, ge=0),
    db: Session = Depends(get_db),
):
    reel = db.query(Reel).filter(Reel.id == reel_db_id).first()
    if not reel:
        raise HTTPException(status_code=404, detail="Post not found.")

    remote_video = reel.video_url
    if slide is not None:
        items = _parse_media_items(reel)
        if 0 <= slide < len(items) and items[slide].remote_url:
            remote_video = items[slide].remote_url

    try:
        video_path = await asyncio.to_thread(
            ensure_video_cached_sync,
            reel.reel_id,
            reel.reel_url,
            remote_video,
            slide,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not load playable video: {exc}",
        )

    return FileResponse(path=str(video_path), media_type="video/mp4")
