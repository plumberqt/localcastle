from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Creator(Base):
    __tablename__ = "creators"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, index=True, nullable=False)
    display_name = Column(String(200), nullable=True)
    profile_url = Column(String(500), nullable=False)
    niche = Column(String(100), index=True, nullable=False, default="General")
    avatar_local = Column(String(300), nullable=True)
    median_views = Column(Float, default=0.0, nullable=False)
    posts_limit = Column(Integer, nullable=True)  # Optional per-creator override; null uses global setting
    last_synced_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    reels = relationship("Reel", back_populates="creator", passive_deletes=True)


class Reel(Base):
    __tablename__ = "reels"

    id = Column(Integer, primary_key=True, index=True)
    creator_id = Column(Integer, ForeignKey("creators.id", ondelete="SET NULL"), nullable=True, index=True)
    archived_username = Column(String(100), nullable=True, index=True)
    archived_niche = Column(String(100), nullable=True, index=True)
    reel_id = Column(String(100), unique=True, index=True, nullable=False)
    reel_url = Column(String(500), nullable=False)
    post_type = Column(String(20), default="REEL", index=True, nullable=False)  # REEL, POST, CAROUSEL
    thumbnail_url = Column(Text, nullable=True)
    local_thumbnail = Column(String(300), nullable=True)
    video_url = Column(Text, nullable=True)
    media_items_json = Column(Text, nullable=True)  # JSON list of {type, local_file, remote_url}
    caption = Column(Text, nullable=True)
    posted_at = Column(DateTime(timezone=True), nullable=True)
    views = Column(Integer, default=0, nullable=False)
    likes = Column(Integer, default=0, nullable=False)
    comments = Column(Integer, default=0, nullable=False)
    engagement_rate = Column(Float, default=0.0, nullable=False)
    outlier_score = Column(Float, default=1.0, nullable=False)
    status = Column(String(20), default="NORMAL", index=True, nullable=False)  # VIRAL, TRENDING, NORMAL
    is_bookmarked = Column(Boolean, default=False, index=True, nullable=False)
    last_scraped_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    creator = relationship("Creator", back_populates="reels")
    snapshots = relationship(
        "MetricSnapshot",
        back_populates="reel",
        cascade="all, delete-orphan",
        order_by="MetricSnapshot.recorded_at.asc()",
    )
    saved_script = relationship(
        "SavedScript",
        back_populates="reel",
        uselist=False,
        cascade="all, delete-orphan",
    )


class MetricSnapshot(Base):
    __tablename__ = "metric_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    reel_db_id = Column(Integer, ForeignKey("reels.id", ondelete="CASCADE"), nullable=False, index=True)
    views = Column(Integer, default=0, nullable=False)
    likes = Column(Integer, default=0, nullable=False)
    comments = Column(Integer, default=0, nullable=False)
    engagement_rate = Column(Float, default=0.0, nullable=False)
    outlier_score = Column(Float, default=1.0, nullable=False)
    recorded_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)

    reel = relationship("Reel", back_populates="snapshots")


class SavedScript(Base):
    __tablename__ = "saved_scripts"

    id = Column(Integer, primary_key=True, index=True)
    reel_db_id = Column(Integer, ForeignKey("reels.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    hook_text = Column(Text, nullable=False)
    full_transcript = Column(Text, nullable=False)
    segments_json = Column(Text, nullable=True)  # JSON list of {start, end, text}
    language = Column(String(20), nullable=True)
    model_used = Column(String(50), default="base", nullable=False)
    duration_seconds = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    reel = relationship("Reel", back_populates="saved_script")


class SyncLog(Base):
    __tablename__ = "sync_logs"

    id = Column(Integer, primary_key=True, index=True)
    started_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    finished_at = Column(DateTime(timezone=True), nullable=True)
    trigger_type = Column(String(30), default="manual", nullable=False)
    status = Column(String(30), default="running", nullable=False)
    creators_processed = Column(Integer, default=0, nullable=False)
    reels_updated = Column(Integer, default=0, nullable=False)
    viral_found = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)
