from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Creator, MetricSnapshot, Reel, SavedScript
from app.schemas import MetricSnapshotOut, ReelOut

router = APIRouter(prefix="/api/reels", tags=["reels"])


def serialize_reel(reel: Reel) -> ReelOut:
    creator = reel.creator
    script = reel.saved_script
    return ReelOut(
        id=reel.id,
        creator_id=reel.creator_id,
        creator_username=creator.username if creator else "unknown",
        creator_display_name=creator.display_name if creator else None,
        creator_niche=creator.niche if creator else "General",
        creator_median_views=creator.median_views if creator else 0.0,
        reel_id=reel.reel_id,
        reel_url=reel.reel_url,
        post_type=reel.post_type or "REEL",
        thumbnail_url=reel.thumbnail_url,
        local_thumbnail=reel.local_thumbnail,
        caption=reel.caption,
        posted_at=reel.posted_at,
        views=reel.views,
        likes=reel.likes,
        comments=reel.comments,
        engagement_rate=reel.engagement_rate,
        outlier_score=reel.outlier_score,
        status=reel.status,
        is_bookmarked=reel.is_bookmarked,
        has_script=script is not None,
        hook_preview=script.hook_text if script else None,
        last_scraped_at=reel.last_scraped_at,
        created_at=reel.created_at,
    )


@router.get("", response_model=List[ReelOut])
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
        .join(Creator, Reel.creator_id == Creator.id)
        .outerjoin(SavedScript, Reel.id == SavedScript.reel_db_id)
        .options(joinedload(Reel.creator), joinedload(Reel.saved_script))
    )

    if niche and niche.lower() != "all":
        query = query.filter(Creator.niche == niche)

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
                Creator.username.ilike(term),
                Creator.niche.ilike(term),
                SavedScript.hook_text.ilike(term),
                SavedScript.full_transcript.ilike(term),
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
    else:  # default: outlier_score
        query = query.order_by(desc(Reel.outlier_score), desc(Reel.views), desc(Reel.likes))

    reels = query.all()
    return [serialize_reel(r) for r in reels]


@router.post("/{reel_db_id}/bookmark", response_model=ReelOut)
def toggle_bookmark(reel_db_id: int, db: Session = Depends(get_db)):
    reel = (
        db.query(Reel)
        .options(joinedload(Reel.creator), joinedload(Reel.saved_script))
        .filter(Reel.id == reel_db_id)
        .first()
    )
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found.")

    reel.is_bookmarked = not reel.is_bookmarked
    db.commit()
    db.refresh(reel)
    return serialize_reel(reel)


@router.get("/{reel_db_id}/snapshots", response_model=List[MetricSnapshotOut])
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
