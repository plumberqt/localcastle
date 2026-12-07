from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class CreatorCreate(BaseModel):
    identifier: str = Field(..., min_length=1, description="Instagram Profile URL or @username")
    niche: str = Field(default="General", min_length=1, max_length=100)
    posts_limit: Optional[int] = Field(default=None, ge=1, le=200)
    sync_immediately: bool = Field(default=False)


class CreatorUpdate(BaseModel):
    niche: Optional[str] = Field(default=None, min_length=1, max_length=100)
    posts_limit: Optional[int] = Field(default=None, ge=1, le=200)


class CreatorOut(BaseModel):
    id: int
    username: str
    display_name: Optional[str] = None
    profile_url: str
    niche: str
    avatar_local: Optional[str] = None
    median_views: float
    posts_limit: Optional[int] = None
    reel_count: int = 0
    viral_count: int = 0
    last_synced_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class MetricSnapshotOut(BaseModel):
    id: int
    views: int
    likes: int
    comments: int
    engagement_rate: float
    outlier_score: float
    recorded_at: datetime

    model_config = {"from_attributes": True}


class TranscriptSegment(BaseModel):
    start: float
    end: float
    text: str


class SavedScriptOut(BaseModel):
    id: int
    reel_db_id: int
    hook_text: str
    full_transcript: str
    segments: List[TranscriptSegment] = []
    language: Optional[str] = None
    model_used: str
    duration_seconds: Optional[float] = None
    created_at: datetime
    updated_at: datetime


class ReelOut(BaseModel):
    id: int
    creator_id: int
    creator_username: str
    creator_display_name: Optional[str] = None
    creator_niche: str
    creator_median_views: float
    reel_id: str
    reel_url: str
    post_type: str = "REEL"
    thumbnail_url: Optional[str] = None
    local_thumbnail: Optional[str] = None
    caption: Optional[str] = None
    posted_at: Optional[datetime] = None
    views: int
    likes: int
    comments: int
    engagement_rate: float
    outlier_score: float
    status: str
    is_bookmarked: bool
    has_script: bool
    hook_preview: Optional[str] = None
    last_scraped_at: datetime
    created_at: datetime


class DashboardStats(BaseModel):
    total_creators: int
    total_reels: int
    viral_outliers: int
    trending_reels: int
    bookmarked_reels: int
    saved_scripts: int
    last_sync_at: Optional[datetime] = None
    local_ip: str
    frontend_network_url: str
    backend_network_url: str
    niches: List[str] = []


class SyncLogOut(BaseModel):
    id: int
    started_at: datetime
    finished_at: Optional[datetime] = None
    trigger_type: str
    status: str
    creators_processed: int
    reels_updated: int
    viral_found: int
    error_message: Optional[str] = None

    model_config = {"from_attributes": True}


class SyncStatusOut(BaseModel):
    is_syncing: bool
    current_creator: Optional[str] = None
    completed_creators: int
    total_creators: int
    reels_updated: int
    status_message: str
    last_sync_at: Optional[datetime] = None
    next_scheduled_sync_at: Optional[datetime] = None
    recent_logs: List[SyncLogOut] = []


class SessionStatusOut(BaseModel):
    connected: bool
    login_in_progress: bool
    session_file_exists: bool
    last_updated: Optional[datetime] = None
    message: str


class CredentialsLoginRequest(BaseModel):
    username: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class CredentialsLoginResponse(BaseModel):
    success: bool
    message: str
    session: SessionStatusOut


class SessionIdSaveRequest(BaseModel):
    sessionid: str = Field(..., min_length=5)
    verify: bool = Field(default=True)


class SessionIdSaveResponse(BaseModel):
    success: bool
    verified: bool
    message: str
    session: SessionStatusOut


class AppSettingsOut(BaseModel):
    whisper_model: str
    script_language: str = "english"
    posts_per_creator: int = 12
    local_ip: str
    frontend_network_url: str
    backend_network_url: str
    session: SessionStatusOut


class AppSettingsUpdate(BaseModel):
    whisper_model: Optional[str] = Field(default=None, pattern="^(base|small)$")
    script_language: Optional[str] = Field(default=None, pattern="^(english|hindi|hinglish)$")
    posts_per_creator: Optional[int] = Field(default=None, ge=1, le=200)


class SavedVaultItemOut(BaseModel):
    reel: ReelOut
    script: Optional[SavedScriptOut] = None


class AnalyticsSummaryOut(BaseModel):
    total_views: int
    total_likes: int
    total_comments: int
    avg_engagement_rate: float
    avg_outlier_score: float
    total_posts: int
    viral_count: int


class AnalyticsSeriesPointOut(BaseModel):
    date_label: str
    sort_key: str
    views: int
    likes: int
    comments: int
    engagement_rate: float
    posts_count: int


class CreatorPerformanceRowOut(BaseModel):
    creator_id: int
    username: str
    display_name: Optional[str] = None
    niche: str
    avatar_local: Optional[str] = None
    posts_count: int
    reels_count: int
    static_count: int
    carousel_count: int
    views: int
    likes: int
    comments: int
    avg_engagement_rate: float
    viral_count: int
    median_views: float


class ContentTypeBreakdownOut(BaseModel):
    post_type: str
    count: int
    views: int
    likes: int
    comments: int
    avg_engagement_rate: float
    viral_count: int


class NicheBreakdownOut(BaseModel):
    niche: str
    creators_count: int
    posts_count: int
    views: int
    likes: int
    comments: int
    avg_engagement_rate: float
    viral_count: int


class CreatorsAnalyticsOut(BaseModel):
    summary: AnalyticsSummaryOut
    series: List[AnalyticsSeriesPointOut]
    creators_breakdown: List[CreatorPerformanceRowOut]
    top_posts: List[ReelOut]
    content_type_breakdown: List[ContentTypeBreakdownOut]
    niche_breakdown: List[NicheBreakdownOut]
