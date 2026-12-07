import asyncio
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Creator, Reel
from app.schemas import CreatorCreate, CreatorOut, CreatorUpdate
from app.services.scheduler import sync_manager
from app.services.scraper import normalize_instagram_identifier

router = APIRouter(prefix="/api/creators", tags=["creators"])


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
    if "posts_limit" in payload.model_fields_set:
        creator.posts_limit = payload.posts_limit
    db.commit()
    db.refresh(creator)
    return _serialize_creator(db, creator)


@router.delete("/{creator_id}")
def delete_creator(creator_id: int, db: Session = Depends(get_db)):
    creator = db.query(Creator).filter(Creator.id == creator_id).first()
    if not creator:
        raise HTTPException(status_code=404, detail="Creator not found.")
    db.delete(creator)
    db.commit()
    return {"deleted": True, "id": creator_id}


@router.post("/{creator_id}/sync")
async def sync_creator_now(creator_id: int, db: Session = Depends(get_db)):
    creator = db.query(Creator).filter(Creator.id == creator_id).first()
    if not creator:
        raise HTTPException(status_code=404, detail="Creator not found.")
    if sync_manager.is_syncing:
        raise HTTPException(status_code=409, detail="A sync job is already running.")

    asyncio.create_task(sync_manager.sync_single_creator(creator_id, trigger_type="single"))
    return {"started": True, "username": creator.username}
