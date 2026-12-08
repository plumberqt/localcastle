from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Creator, Reel
from app.routers.reels import serialize_reel
from app.schemas import (
    AnalyticsSeriesPointOut,
    AnalyticsSummaryOut,
    ContentTypeBreakdownOut,
    CreatorPerformanceRowOut,
    CreatorsAnalyticsOut,
    NicheBreakdownOut,
)

router = APIRouter(prefix="/api/creators-analytics", tags=["analytics"])


def _ensure_utc(dt: Optional[datetime]) -> datetime:
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _bucket_for_date(dt: datetime, granularity: str) -> tuple[str, str]:
    if granularity == "monthly":
        return dt.strftime("%Y-%m"), dt.strftime("%b %Y")
    if granularity == "weekly":
        iso_year, iso_week, _ = dt.isocalendar()
        week_start = dt - timedelta(days=dt.weekday())
        return f"{iso_year}-W{iso_week:02d}", f"Wk {week_start.strftime('%m/%d')}"
    return dt.strftime("%Y-%m-%d"), dt.strftime("%m/%d/%y")


@router.get("", response_model=CreatorsAnalyticsOut)
def get_creators_analytics(
    days: int = Query(default=28, ge=0, le=3650, description="0 = All Time"),
    post_type: str = Query(default="all"),
    creator_id: Optional[int] = Query(default=None),
    niche: Optional[str] = Query(default=None),
    min_views: Optional[int] = Query(default=None, ge=0),
    min_likes: Optional[int] = Query(default=None, ge=0),
    min_comments: Optional[int] = Query(default=None, ge=0),
    status: str = Query(default="all"),
    granularity: str = Query(default="daily"),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    cutoff = (now - timedelta(days=days)) if days > 0 else None

    all_creators = db.query(Creator).order_by(Creator.username.asc()).all()
    creators_by_id: Dict[int, Creator] = {c.id: c for c in all_creators}

    query = (
        db.query(Reel)
        .outerjoin(Creator, Reel.creator_id == Creator.id)
        .options(joinedload(Reel.creator))
    )

    niche_expr = func.coalesce(Creator.niche, Reel.archived_niche)

    if creator_id is not None:
        query = query.filter(Reel.creator_id == creator_id)
    if niche and niche.lower() != "all":
        query = query.filter(niche_expr == niche)
    if post_type and post_type.lower() != "all":
        query = query.filter(Reel.post_type == post_type.upper())
    if min_views is not None:
        query = query.filter(Reel.views >= min_views)
    if min_likes is not None:
        query = query.filter(Reel.likes >= min_likes)
    if min_comments is not None:
        query = query.filter(Reel.comments >= min_comments)

    status_lower = status.lower()
    if status_lower == "viral":
        query = query.filter(Reel.outlier_score >= 2.0)
    elif status_lower == "trending":
        query = query.filter(Reel.outlier_score >= 1.5)

    posts = query.all()

    filtered_posts: List[Reel] = []
    for p in posts:
        effective_dt = _ensure_utc(p.posted_at or p.created_at)
        if cutoff is not None and effective_dt < cutoff:
            continue
        filtered_posts.append(p)

    total_views = sum(p.views for p in filtered_posts)
    total_likes = sum(p.likes for p in filtered_posts)
    total_comments = sum(p.comments for p in filtered_posts)
    total_posts = len(filtered_posts)
    viral_count = sum(1 for p in filtered_posts if p.outlier_score >= 2.0)

    eng_samples = [p.engagement_rate for p in filtered_posts if p.views > 0]
    avg_eng = round(sum(eng_samples) / len(eng_samples), 2) if eng_samples else 0.0
    avg_outlier = (
        round(sum(p.outlier_score for p in filtered_posts) / total_posts, 2)
        if total_posts > 0
        else 0.0
    )

    summary = AnalyticsSummaryOut(
        total_views=total_views,
        total_likes=total_likes,
        total_comments=total_comments,
        avg_engagement_rate=avg_eng,
        avg_outlier_score=avg_outlier,
        total_posts=total_posts,
        viral_count=viral_count,
    )

    buckets: Dict[str, dict] = {}
    for p in filtered_posts:
        dt = _ensure_utc(p.posted_at or p.created_at)
        sort_key, label = _bucket_for_date(dt, granularity)
        if sort_key not in buckets:
            buckets[sort_key] = {
                "date_label": label,
                "sort_key": sort_key,
                "views": 0,
                "likes": 0,
                "comments": 0,
                "eng_sum": 0.0,
                "eng_cnt": 0,
                "posts_count": 0,
            }
        b = buckets[sort_key]
        b["views"] += p.views
        b["likes"] += p.likes
        b["comments"] += p.comments
        b["posts_count"] += 1
        if p.views > 0:
            b["eng_sum"] += p.engagement_rate
            b["eng_cnt"] += 1

    series = [
        AnalyticsSeriesPointOut(
            date_label=b["date_label"],
            sort_key=b["sort_key"],
            views=b["views"],
            likes=b["likes"],
            comments=b["comments"],
            engagement_rate=round(b["eng_sum"] / b["eng_cnt"], 2) if b["eng_cnt"] > 0 else 0.0,
            posts_count=b["posts_count"],
        )
        for b in sorted(buckets.values(), key=lambda x: x["sort_key"])
    ]

    # Per-creator breakdown (active creators + archived usernames if any kept posts)
    by_username: Dict[str, List[Reel]] = defaultdict(list)
    for p in filtered_posts:
        uname = p.creator.username if p.creator else (p.archived_username or "unknown")
        by_username[uname].append(p)

    creators_breakdown: List[CreatorPerformanceRowOut] = []
    seen_usernames = set()

    target_creators = (
        [creators_by_id[creator_id]]
        if creator_id is not None and creator_id in creators_by_id
        else all_creators
    )
    for c in target_creators:
        if niche and niche.lower() != "all" and c.niche != niche:
            continue
        c_posts = by_username.get(c.username, [])
        if (min_views or min_likes or min_comments or status_lower != "all") and not c_posts:
            continue
        seen_usernames.add(c.username)
        c_eng = [p.engagement_rate for p in c_posts if p.views > 0]
        creators_breakdown.append(
            CreatorPerformanceRowOut(
                creator_id=c.id,
                username=c.username,
                display_name=c.display_name,
                niche=c.niche,
                avatar_local=c.avatar_local,
                posts_count=len(c_posts),
                reels_count=sum(1 for p in c_posts if (p.post_type or "REEL") == "REEL"),
                static_count=sum(1 for p in c_posts if p.post_type == "POST"),
                carousel_count=sum(1 for p in c_posts if p.post_type == "CAROUSEL"),
                views=sum(p.views for p in c_posts),
                likes=sum(p.likes for p in c_posts),
                comments=sum(p.comments for p in c_posts),
                avg_engagement_rate=round(sum(c_eng) / len(c_eng), 2) if c_eng else 0.0,
                viral_count=sum(1 for p in c_posts if p.outlier_score >= 2.0),
                median_views=c.median_views,
            )
        )

    # Also include archived usernames whose data was kept
    if creator_id is None:
        for uname, c_posts in by_username.items():
            if uname in seen_usernames:
                continue
            c_eng = [p.engagement_rate for p in c_posts if p.views > 0]
            creators_breakdown.append(
                CreatorPerformanceRowOut(
                    creator_id=None,
                    username=uname,
                    display_name=None,
                    niche=c_posts[0].archived_niche or "General",
                    avatar_local=None,
                    posts_count=len(c_posts),
                    reels_count=sum(1 for p in c_posts if (p.post_type or "REEL") == "REEL"),
                    static_count=sum(1 for p in c_posts if p.post_type == "POST"),
                    carousel_count=sum(1 for p in c_posts if p.post_type == "CAROUSEL"),
                    views=sum(p.views for p in c_posts),
                    likes=sum(p.likes for p in c_posts),
                    comments=sum(p.comments for p in c_posts),
                    avg_engagement_rate=round(sum(c_eng) / len(c_eng), 2) if c_eng else 0.0,
                    viral_count=sum(1 for p in c_posts if p.outlier_score >= 2.0),
                    median_views=0.0,
                )
            )

    creators_breakdown.sort(key=lambda r: (r.views, r.likes, r.comments), reverse=True)

    sorted_top = sorted(
        filtered_posts,
        key=lambda p: (p.views, p.likes, p.comments, p.outlier_score),
        reverse=True,
    )[:100]
    top_posts = [serialize_reel(p) for p in sorted_top]

    type_groups: Dict[str, List[Reel]] = defaultdict(list)
    for p in filtered_posts:
        type_groups[p.post_type or "REEL"].append(p)

    content_type_breakdown: List[ContentTypeBreakdownOut] = []
    for t in ("REEL", "POST", "CAROUSEL"):
        grp = type_groups.get(t, [])
        t_eng = [p.engagement_rate for p in grp if p.views > 0]
        content_type_breakdown.append(
            ContentTypeBreakdownOut(
                post_type=t,
                count=len(grp),
                views=sum(p.views for p in grp),
                likes=sum(p.likes for p in grp),
                comments=sum(p.comments for p in grp),
                avg_engagement_rate=round(sum(t_eng) / len(t_eng), 2) if t_eng else 0.0,
                viral_count=sum(1 for p in grp if p.outlier_score >= 2.0),
            )
        )

    niche_groups: Dict[str, List[Reel]] = defaultdict(list)
    niche_creators: Dict[str, set] = defaultdict(set)
    for p in filtered_posts:
        n_name = p.creator.niche if p.creator else (p.archived_niche or "General")
        uname = p.creator.username if p.creator else (p.archived_username or "unknown")
        niche_groups[n_name].append(p)
        niche_creators[n_name].add(uname)

    niche_breakdown: List[NicheBreakdownOut] = []
    for n_name, grp in niche_groups.items():
        n_eng = [p.engagement_rate for p in grp if p.views > 0]
        niche_breakdown.append(
            NicheBreakdownOut(
                niche=n_name,
                creators_count=len(niche_creators[n_name]),
                posts_count=len(grp),
                views=sum(p.views for p in grp),
                likes=sum(p.likes for p in grp),
                comments=sum(p.comments for p in grp),
                avg_engagement_rate=round(sum(n_eng) / len(n_eng), 2) if n_eng else 0.0,
                viral_count=sum(1 for p in grp if p.outlier_score >= 2.0),
            )
        )
    niche_breakdown.sort(key=lambda x: (x.views, x.likes), reverse=True)

    return CreatorsAnalyticsOut(
        summary=summary,
        series=series,
        creators_breakdown=creators_breakdown,
        top_posts=top_posts,
        content_type_breakdown=content_type_breakdown,
        niche_breakdown=niche_breakdown,
    )
