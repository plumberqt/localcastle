export interface Creator {
  id: number;
  username: string;
  display_name: string | null;
  profile_url: string;
  niche: string;
  avatar_local: string | null;
  median_views: number;
  posts_limit: number | null;
  reel_count: number;
  viral_count: number;
  last_synced_at: string | null;
  created_at: string;
}

export interface Reel {
  id: number;
  creator_id: number;
  creator_username: string;
  creator_display_name: string | null;
  creator_niche: string;
  creator_median_views: number;
  reel_id: string;
  reel_url: string;
  post_type: "REEL" | "POST" | "CAROUSEL" | string;
  thumbnail_url: string | null;
  local_thumbnail: string | null;
  caption: string | null;
  posted_at: string | null;
  views: number;
  likes: number;
  comments: number;
  engagement_rate: number;
  outlier_score: number;
  status: "VIRAL" | "TRENDING" | "NORMAL" | string;
  is_bookmarked: boolean;
  has_script: boolean;
  hook_preview: string | null;
  last_scraped_at: string;
  created_at: string;
}

export interface MetricSnapshot {
  id: number;
  views: number;
  likes: number;
  comments: number;
  engagement_rate: number;
  outlier_score: number;
  recorded_at: string;
}

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface SavedScript {
  id: number;
  reel_db_id: number;
  hook_text: string;
  full_transcript: string;
  segments: TranscriptSegment[];
  language: string | null;
  model_used: string;
  duration_seconds: number | null;
  created_at: string;
  updated_at: string;
}

export interface SavedVaultItem {
  reel: Reel;
  script: SavedScript | null;
}

export interface DashboardStats {
  total_creators: number;
  total_reels: number;
  viral_outliers: number;
  trending_reels: number;
  bookmarked_reels: number;
  saved_scripts: number;
  last_sync_at: string | null;
  local_ip: string;
  frontend_network_url: string;
  backend_network_url: string;
  niches: string[];
}

export interface SyncLog {
  id: number;
  started_at: string;
  finished_at: string | null;
  trigger_type: string;
  status: string;
  creators_processed: number;
  reels_updated: number;
  viral_found: number;
  error_message: string | null;
}

export interface SyncStatus {
  is_syncing: boolean;
  current_creator: string | null;
  completed_creators: number;
  total_creators: number;
  reels_updated: number;
  status_message: string;
  last_sync_at: string | null;
  next_scheduled_sync_at: string | null;
  recent_logs: SyncLog[];
}

export interface SessionStatus {
  connected: boolean;
  login_in_progress: boolean;
  session_file_exists: boolean;
  last_updated: string | null;
  message: string;
}

export type ScriptLanguage = "english" | "hindi" | "hinglish";

export interface AppSettings {
  whisper_model: "base" | "small";
  script_language: ScriptLanguage;
  posts_per_creator: number;
  local_ip: string;
  frontend_network_url: string;
  backend_network_url: string;
  session: SessionStatus;
}

export interface AnalyticsSummary {
  total_views: number;
  total_likes: number;
  total_comments: number;
  avg_engagement_rate: number;
  avg_outlier_score: number;
  total_posts: number;
  viral_count: number;
}

export interface AnalyticsSeriesPoint {
  date_label: string;
  sort_key: string;
  views: number;
  likes: number;
  comments: number;
  engagement_rate: number;
  posts_count: number;
}

export interface CreatorPerformanceRow {
  creator_id: number;
  username: string;
  display_name: string | null;
  niche: string;
  avatar_local: string | null;
  posts_count: number;
  reels_count: number;
  static_count: number;
  carousel_count: number;
  views: number;
  likes: number;
  comments: number;
  avg_engagement_rate: number;
  viral_count: number;
  median_views: number;
}

export interface ContentTypeBreakdown {
  post_type: string;
  count: number;
  views: number;
  likes: number;
  comments: number;
  avg_engagement_rate: number;
  viral_count: number;
}

export interface NicheBreakdown {
  niche: string;
  creators_count: number;
  posts_count: number;
  views: number;
  likes: number;
  comments: number;
  avg_engagement_rate: number;
  viral_count: number;
}

export interface CreatorsAnalytics {
  summary: AnalyticsSummary;
  series: AnalyticsSeriesPoint[];
  creators_breakdown: CreatorPerformanceRow[];
  top_posts: Reel[];
  content_type_breakdown: ContentTypeBreakdown[];
  niche_breakdown: NicheBreakdown[];
}
