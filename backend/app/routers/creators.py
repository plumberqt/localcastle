import asyncio
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import MEDIA_DIR, THUMBNAILS_DIR
from app.database import get_db
from app.models import Creator, Reel
from app.schemas import ArchivedCreatorDataOut, CreatorCreate, CreatorOut, CreatorUpdate
from app.services.scheduler import sync_manager
from app.services.scraper import normalize_instagram_identifier

router = APIRouter(prefix="/api/creators", tags=["creators"])


def _delete_reel_local_files(reel_id: str) -> None:
    for pattern_dir, pattern in (
        (THUMBNAILS_DIR, f"{reel_id}.jpg"),
        (THUMBNAILS_DIR, f"{reel_id}_slide_*.jpg"),
        (MEDIA_DIR, f"{reel_id}*.mp4"),
    ):
        for p in pattern_dir.glob(pattern):
            try:
                p.unlink(missing_ok=True)
            except Exception:
                pass


def _serialize_creator(db: Session, c: Creator) -> CreatorOut:
    reel_count = db.query(func.count(Reel.id)).filter(Reel.creator_id == c.id).scalar() or 0
    viral_count = (
        db.query(func.count(Reel.id))
        .filter(Reel.creator_id == c.id, Reel.outlier_score >= 2.0)
        .scalar()
        or 0
    )
    return CreatorOut(
        id=c.id,
        username=c.username,
        display_name=c.display_name,
        profile_url=c.profile_url,
        niche=c.niche,
        avatar_local=c.avatar_local,
        median_views=c.median_views,
        posts_limit=c.posts_limit,
        reel_count=reel_count,
        viral_count=viral_count,
        last_synced_at=c.last_synced_at,
        created_at=c.created_at,
    )


@router.get("", response_model=List[CreatorOut])
def list_creators(db: Session = Depends(get_db)):
    creators = db.query(Creator).order_by(Creator.created_at.desc()).all()
    return [_serialize_creator(db, c) for c in creators]


@router.get("/archived", response_model=List[ArchivedCreatorDataOut])
def list_archived_creator_data(db: Session = Depends(get_db)):
    """List removed creators whose fetched posts are still preserved locally."""
    rows = (
        db.query(
            Reel.archived_username,
            func.max(Reel.archived_niche),
            func.count(Reel.id),
        )
        .filter(Reel.creator_id.is_(None), Reel.archived_username.isnot(None))
        .group_by(Reel.archived_username)
        .order_by(func.count(Reel.id).desc())
        .all()
    )
    return [
        ArchivedCreatorDataOut(
            username=row[0] or "unknown",
            niche=row[1] or "General",
            posts_count=row[2] or 0,
        )
        for row in rows
    ]


@router.delete("/archived/{username}")
def delete_archived_creator_data(username: str, db: Session = Depends(get_db)):
    """Delete all kept posts and local media files for a previously removed creator."""
    clean_user = username.lstrip("@").lower()
    reels = (
        db.query(Reel)
        .filter(Reel.creator_id.is_(None), Reel.archived_username == clean_user)
        .all()
    )
    if not reels:
        raise HTTPException(status_code=404, detail="No archived data found for this username.")

    deleted_count = len(reels)
    for r in reels:
        _delete_reel_local_files(r.reel_id)
        db.delete(r)

    avatar_file = THUMBNAILS_DIR / f"avatar_{clean_user}.jpg"
    avatar_file.unlink(missing_ok=True)
    db.commit()
    return {"deleted": True, "username": clean_user, "posts_deleted": deleted_count}


@router.post("", response_model=CreatorOut)
async def add_creator(payload: CreatorCreate, db: Session = Depends(get_db)):
    try:
        username, profile_url = normalize_instagram_identifier(payload.identifier)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    existing = db.query(Creator).filter(Creator.username == username).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Creator @{username} is already tracked under niche '{existing.niche}'.",
        )

    creator = Creator(
        username=username,
        profile_url=profile_url,
        niche=payload.niche.strip() or "General",
        posts_limit=payload.posts_limit,
    )
    db.add(creator)
    db.commit()
    db.refresh(creator)

    # Re-link any previously preserved posts for this username if re-added
    orphaned = (
        db.query(Reel)
        .filter(Reel.creator_id.is_(None), Reel.archived_username == username)
        .all()
    )
    for r in orphaned:
        r.creator_id = creator.id
        r.archived_niche = creator.niche
    if orphaned:
        db.commit()

    if payload.sync_immediately and not sync_manager.is_syncing:
        asyncio.create_task(sync_manager.sync_single_creator(creator.id, trigger_type="single"))

    return _serialize_creator(db, creator)


@router.patch("/{creator_id}", response_model=CreatorOut)
def update_creator(creator_id: int, payload: CreatorUpdate, db: Session = Depends(get_db)):
    creator = db.query(Creator).filter(Creator.id == creator_id).first()
    if not creator:
        raise HTTPException(status_code=404, detail="Creator not found.")
    if payload.niche is not None:
        creator.niche = payload.niche.strip() or "General"
        db.query(Reel).filter(Reel.creator_id == creator.id).update(
            {"archived_niche": creator.niche}
        )
    if "posts_limit" in payload.model_fields_set:
        creator.posts_limit = payload.posts_limit
    db.commit()
    db.refresh(creator)
    return _serialize_creator(db, creator)


@router.delete("/{creator_id}")
def delete_creator(
    creator_id: int,
    delete_data: bool = Query(
        default=False,
        description="If true, delete all fetched posts & media for this creator; if false, keep fetched data.",
    ),
    db: Session = Depends(get_db),
):
    creator = db.query(Creator).filter(Creator.id == creator_id).first()
    if not creator:
        raise HTTPException(status_code=404, detail="Creator not found.")

    creator_reels = db.query(Reel).filter(Reel.creator_id == creator.id).all()
    if delete_data:
        for r in creator_reels:
            _delete_reel_local_files(r.reel_id)
            db.delete(r)
        avatar_file = THUMBNAILS_DIR / f"avatar_{creator.username}.jpg"
        avatar_file.unlink(missing_ok=True)
    else:
        # Preserve all fetched posts while detaching from active Creator tracking
        for r in creator_reels:
            r.archived_username = creator.username
            r.archived_niche = creator.niche
            r.creator_id = None

    db.delete(creator)
    db.commit()
    return {"deleted": True, "id": creator_id, "data_deleted": delete_data}


@router.post("/{creator_id}/sync")
async def sync_creator_now(creator_id: int, db: Session = Depends(get_db)):
    creator = db.query(Creator).filter(Creator.id == creator_id).first()
    if not creator:
        raise HTTPException(status_code=404, detail="Creator not found.")
    if sync_manager.is_syncing:
        raise HTTPException(status_code=409, detail="A sync job is already running.")

    asyncio.create_task(sync_manager.sync_single_creator(creator_id, trigger_type="single"))
    return {"started": True, "username": creator.username}
