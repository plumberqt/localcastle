import asyncio
import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Creator, Reel, SavedScript
from app.routers.reels import serialize_reel
from app.schemas import SavedScriptOut, SavedVaultItemOut, TranscriptSegment
from app.services.transcriber import (
    VALID_SCRIPT_LANGUAGES,
    extract_and_save_script_sync,
    get_script_language,
    get_whisper_model_name,
    persist_saved_script,
)

router = APIRouter(prefix="/api", tags=["scripts"])


def _serialize_script(s: SavedScript) -> SavedScriptOut:
    raw_segments = []
    if s.segments_json:
        try:
            raw_segments = json.loads(s.segments_json)
        except Exception:
            raw_segments = []
    segments = [TranscriptSegment(**seg) for seg in raw_segments]
    return SavedScriptOut(
        id=s.id,
        reel_db_id=s.reel_db_id,
        hook_text=s.hook_text,
        full_transcript=s.full_transcript,
        segments=segments,
        language=s.language,
        model_used=s.model_used,
        duration_seconds=s.duration_seconds,
        created_at=s.created_at,
        updated_at=s.updated_at,
    )


@router.post("/scripts/extract/{reel_db_id}", response_model=SavedScriptOut)
async def extract_hook_and_script(
    reel_db_id: int,
    force: bool = Query(default=False),
    language: Optional[str] = Query(default=None, description="english | hindi | hinglish"),
    db: Session = Depends(get_db),
):
    reel = db.query(Reel).filter(Reel.id == reel_db_id).first()
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found.")

    if not force:
        existing = db.query(SavedScript).filter(SavedScript.reel_db_id == reel.id).first()
        if existing:
            return _serialize_script(existing)

    model_name = get_whisper_model_name()
    target_lang = (
        language.lower().strip()
        if language and language.lower().strip() in VALID_SCRIPT_LANGUAGES
        else get_script_language()
    )
    try:
        result = await asyncio.to_thread(
            extract_and_save_script_sync,
            reel.reel_url,
            reel.reel_id,
            model_name,
            target_lang,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to extract script locally: {exc}",
        )

    saved = persist_saved_script(db, reel, result)
    return _serialize_script(saved)


@router.get("/scripts/{reel_db_id}", response_model=SavedScriptOut)
def get_saved_script(reel_db_id: int, db: Session = Depends(get_db)):
    script = db.query(SavedScript).filter(SavedScript.reel_db_id == reel_db_id).first()
    if not script:
        raise HTTPException(status_code=404, detail="No saved script found for this Reel.")
    return _serialize_script(script)


@router.delete("/scripts/{reel_db_id}")
def delete_saved_script(reel_db_id: int, db: Session = Depends(get_db)):
    script = db.query(SavedScript).filter(SavedScript.reel_db_id == reel_db_id).first()
    if not script:
        raise HTTPException(status_code=404, detail="Saved script not found.")
    db.delete(script)
    db.commit()
    return {"deleted": True}


@router.get("/vault", response_model=List[SavedVaultItemOut])
def get_saved_vault(
    niche: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    only_with_scripts: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Reel)
        .join(Creator, Reel.creator_id == Creator.id)
        .outerjoin(SavedScript, Reel.id == SavedScript.reel_db_id)
        .options(joinedload(Reel.creator), joinedload(Reel.saved_script))
    )

    if only_with_scripts:
        query = query.filter(SavedScript.id.isnot(None))
    else:
        query = query.filter(
            or_(Reel.is_bookmarked.is_(True), SavedScript.id.isnot(None))
        )

    if niche and niche.lower() != "all":
        query = query.filter(Creator.niche == niche)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Reel.caption.ilike(term),
                Creator.username.ilike(term),
                SavedScript.hook_text.ilike(term),
                SavedScript.full_transcript.ilike(term),
            )
        )

    reels = query.order_by(desc(SavedScript.updated_at), desc(Reel.outlier_score)).all()
    return [
        SavedVaultItemOut(
            reel=serialize_reel(r),
            script=_serialize_script(r.saved_script) if r.saved_script else None,
        )
        for r in reels
    ]
