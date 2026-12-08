import json
import logging
import math
import random
import re
import statistics
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import httpx
from playwright.sync_api import Page, Response, sync_playwright
from sqlalchemy.orm import Session

from app.config import IG_SESSION_PATH, THUMBNAILS_DIR, ensure_data_dirs
from app.models import Creator, MetricSnapshot, Reel

logger = logging.getLogger(__name__)


def normalize_instagram_identifier(identifier: str) -> Tuple[str, str]:
    """Normalize an Instagram URL, @handle, or username into (username, profile_url)."""
    raw = identifier.strip()
    if not raw:
        raise ValueError("Creator identifier cannot be empty.")

    if "instagram.com" in raw.lower():
        if not raw.startswith(("http://", "https://")):
            raw = "https://" + raw
        parsed = urlparse(raw)
        parts = [p for p in parsed.path.split("/") if p]
        if not parts:
            raise ValueError("Could not extract username from Instagram URL.")
        reserved = {"reel", "reels", "p", "stories", "explore", "accounts", "tv"}
        username = parts[0].lstrip("@").lower()
        if username in reserved:
            raise ValueError(f"Please provide a creator profile URL or username, not /{username}/.")
    else:
        username = raw.lstrip("@").strip("/").split("/")[0].lower()

    if not re.match(r"^[a-z0-9._]{1,30}$", username):
        raise ValueError(f"Invalid Instagram username format: '{username}'.")

    return username, f"https://www.instagram.com/{username}/"


def parse_compact_number(text: Optional[str]) -> int:
    """Parse compact Instagram counts like '1.2M', '45.3K', '12,345' into integers."""
    if not text:
        return 0
    cleaned = str(text).strip().upper().replace(",", "").replace(" ", "")
    match = re.search(r"(\d+(?:\.\d+)?)\s*([KMB])?", cleaned)
    if not match:
        return 0
    num = float(match.group(1))
    suffix = match.group(2)
    if suffix == "K":
        num *= 1_000
    elif suffix == "M":
        num *= 1_000_000
    elif suffix == "B":
        num *= 1_000_000_000
    return int(round(num))


def _extract_caption(node: dict) -> Optional[str]:
    cap = node.get("caption")
    if isinstance(cap, dict):
        return cap.get("text")
    if isinstance(cap, str):
        return cap
    edges = node.get("edge_media_to_caption", {}).get("edges", [])
    if edges and isinstance(edges, list):
        first = edges[0]
        if isinstance(first, dict):
            return first.get("node", {}).get("text")
    return None


def _extract_thumbnail_url(node: dict) -> Optional[str]:
    iv2 = node.get("image_versions2", {})
    if isinstance(iv2, dict):
        candidates = iv2.get("candidates", [])
        if candidates and isinstance(candidates, list):
            return candidates[0].get("url")
    carousel_media = node.get("carousel_media")
    if isinstance(carousel_media, list) and carousel_media:
        first_slide = carousel_media[0]
        if isinstance(first_slide, dict):
            slide_iv2 = first_slide.get("image_versions2", {})
            if isinstance(slide_iv2, dict):
                cands = slide_iv2.get("candidates", [])
                if cands:
                    return cands[0].get("url")
    for key in ("thumbnail_src", "display_url", "display_uri", "cover_frame_url"):
        val = node.get(key)
        if isinstance(val, str) and val.startswith("http"):
            return val
    return None


def _extract_video_url(node: dict) -> Optional[str]:
    vv = node.get("video_versions")
    if isinstance(vv, list) and vv:
        url = vv[0].get("url")
        if isinstance(url, str) and url.startswith("http"):
            return url
    v_url = node.get("video_url")
    if isinstance(v_url, str) and v_url.startswith("http"):
        return v_url
    return None


def _extract_media_items(node: dict) -> List[dict]:
    """Extract all carousel slides or single image/video media items."""
    items: List[dict] = []

    carousel_media = node.get("carousel_media")
    if isinstance(carousel_media, list) and carousel_media:
        for slide in carousel_media:
            if not isinstance(slide, dict):
                continue
            vid = _extract_video_url(slide)
            img = _extract_thumbnail_url(slide)
            items.append(
                {
                    "type": "video" if vid or slide.get("media_type") == 2 else "image",
                    "remote_url": vid or img,
                    "thumb_url": img,
                    "local_file": None,
                }
            )
        return items

    sidecar_edges = node.get("edge_sidecar_to_children", {}).get("edges", [])
    if isinstance(sidecar_edges, list) and sidecar_edges:
        for edge in sidecar_edges:
            sub = edge.get("node", {}) if isinstance(edge, dict) else {}
            if not sub:
                continue
            vid = _extract_video_url(sub)
            img = _extract_thumbnail_url(sub)
            items.append(
                {
                    "type": "video" if vid or sub.get("is_video") else "image",
                    "remote_url": vid or img,
                    "thumb_url": img,
                    "local_file": None,
                }
            )
        return items

    vid = _extract_video_url(node)
    img = _extract_thumbnail_url(node)
    if vid or img:
        items.append(
            {
                "type": "video" if vid or node.get("media_type") == 2 or node.get("is_video") else "image",
                "remote_url": vid or img,
                "thumb_url": img,
                "local_file": None,
            }
        )
    return items


def _extract_posted_at(node: dict) -> Optional[datetime]:
    ts = node.get("taken_at") or node.get("taken_at_timestamp")
    if isinstance(ts, (int, float)) and ts > 0:
        return datetime.fromtimestamp(ts, tz=timezone.utc)
    return None


def _detect_post_type(node: dict) -> Optional[str]:
    """Classify an Instagram media node as 'CAROUSEL', 'REEL', or 'POST'."""
    if (
        isinstance(node.get("carousel_media"), list)
        and len(node.get("carousel_media")) > 0
    ) or (node.get("carousel_media_count") or 0) > 1 or node.get("media_type") == 8 or node.get(
        "__typename"
    ) == "GraphSidecar" or isinstance(node.get("edge_sidecar_to_children"), dict):
        return "CAROUSEL"

    if (
        node.get("product_type") == "clips"
        or node.get("media_type") == 2
        or node.get("is_video") is True
        or node.get("__typename") == "GraphVideo"
        or "play_count" in node
        or "ig_play_count" in node
        or "video_view_count" in node
    ):
        return "REEL"

    if (
        node.get("media_type") == 1
        or node.get("__typename") == "GraphImage"
        or node.get("product_type") == "feed"
        or _extract_thumbnail_url(node) is not None
    ):
        return "POST"

    return None


def _walk_json_for_posts(obj: Any, collected: Dict[str, dict], profile_meta: dict) -> None:
    """Recursively scan Instagram JSON payloads for Reels, Static Posts, Carousels, and profile metadata."""
    if isinstance(obj, dict):
        if "username" in obj and ("profile_pic_url_hd" in obj or "profile_pic_url" in obj) and "full_name" in obj:
            if not profile_meta.get("display_name") and obj.get("full_name"):
                profile_meta["display_name"] = obj.get("full_name")
            pic = obj.get("profile_pic_url_hd") or obj.get("profile_pic_url")
            if not profile_meta.get("avatar_url") and isinstance(pic, str):
                profile_meta["avatar_url"] = pic

        candidate = obj.get("media") if isinstance(obj.get("media"), dict) else obj
        code = candidate.get("code") or candidate.get("shortcode")

        if isinstance(code, str) and len(code) >= 5 and (
            "media_type" in candidate
            or "product_type" in candidate
            or "__typename" in candidate
            or "like_count" in candidate
            or "play_count" in candidate
            or "image_versions2" in candidate
            or "display_url" in candidate
        ):
            post_type = _detect_post_type(candidate)
            if post_type:
                views = (
                    candidate.get("play_count")
                    or candidate.get("ig_play_count")
                    or candidate.get("video_view_count")
                    or candidate.get("view_count")
                    or 0
                )
                likes = (
                    candidate.get("like_count")
                    or candidate.get("edge_liked_by", {}).get("count")
                    or candidate.get("edge_media_preview_like", {}).get("count")
                    or 0
                )
                comments = (
                    candidate.get("comment_count")
                    or candidate.get("edge_media_to_comment", {}).get("count")
                    or candidate.get("edge_media_preview_comment", {}).get("count")
                    or 0
                )
                caption = _extract_caption(candidate)
                thumb = _extract_thumbnail_url(candidate)
                video_url = _extract_video_url(candidate)
                media_items = _extract_media_items(candidate)
                posted_at = _extract_posted_at(candidate)

                existing = collected.get(code, {})
                resolved_type = existing.get("post_type")
                if not resolved_type or resolved_type == "POST":
                    resolved_type = post_type

                existing_items = existing.get("media_items") or []
                best_items = media_items if len(media_items) >= len(existing_items) else existing_items

                url_segment = "reel" if resolved_type == "REEL" else "p"
                collected[code] = {
                    "reel_id": code,
                    "reel_url": f"https://www.instagram.com/{url_segment}/{code}/",
                    "post_type": resolved_type,
                    "thumbnail_url": thumb or existing.get("thumbnail_url"),
                    "video_url": video_url or existing.get("video_url"),
                    "media_items": best_items,
                    "caption": caption if caption is not None else existing.get("caption"),
                    "posted_at": posted_at or existing.get("posted_at"),
                    "views": max(int(views or 0), int(existing.get("views", 0))),
                    "likes": max(int(likes or 0), int(existing.get("likes", 0))),
                    "comments": max(int(comments or 0), int(existing.get("comments", 0))),
                }

        for v in obj.values():
            if isinstance(v, (dict, list)):
                _walk_json_for_posts(v, collected, profile_meta)

    elif isinstance(obj, list):
        for item in obj:
            if isinstance(item, (dict, list)):
                _walk_json_for_posts(item, collected, profile_meta)


def _human_scroll_to_target(page: Page, collected: Dict[str, dict], target_count: int) -> None:
    """Perform human-like scrolling until target_count posts are collected or feed ends."""
    max_rounds = min(35, max(4, math.ceil(target_count / 3) + 2))
    stagnant_rounds = 0
    prev_height = 0

    for _ in range(max_rounds):
        dom_count = 0
        try:
            dom_count = page.evaluate(
                "() => document.querySelectorAll('a[href*=\"/p/\"], a[href*=\"/reel/\"]').length"
            )
        except Exception:
            pass

        if len(collected) >= target_count and dom_count >= target_count:
            break

        delta_y = random.randint(520, 880)
        try:
            page.mouse.move(random.randint(300, 900), random.randint(250, 650))
            page.mouse.wheel(0, delta_y)
        except Exception:
            page.evaluate(f"window.scrollBy(0, {delta_y})")

        time.sleep(random.uniform(1.1, 2.2))

        try:
            cur_height = page.evaluate("() => document.body.scrollHeight")
            if cur_height == prev_height:
                stagnant_rounds += 1
                if stagnant_rounds >= 3:
                    break
            else:
                stagnant_rounds = 0
                prev_height = cur_height
        except Exception:
            pass


def _dismiss_popups(page: Page) -> None:
    selectors = [
        "button:has-text('Not Now')",
        "button:has-text('Not now')",
        "button:has-text('Decline optional cookies')",
        "button:has-text('Allow essential and optional cookies')",
        "[aria-label='Close']",
    ]
    for sel in selectors:
        try:
            btn = page.locator(sel).first
            if btn.is_visible(timeout=500):
                btn.click(timeout=900)
                time.sleep(0.3)
        except Exception:
            pass


def _extract_dom_posts(page: Page, limit: int) -> List[dict]:
    """Extract rendered profile grid links (/reel/ and /p/) in display order."""
    script = """
    (maxItems) => {
        const anchors = Array.from(document.querySelectorAll('a[href*="/reel/"], a[href*="/p/"]'));
        const seen = new Set();
        const results = [];
        for (const a of anchors) {
            const href = a.getAttribute('href') || '';
            const match = href.match(/\\/(reel|p)\\/([A-Za-z0-9_-]+)/);
            if (!match) continue;
            const kind = match[1];
            const code = match[2];
            if (seen.has(code)) continue;
            seen.add(code);

            let postType = 'POST';
            const svgs = Array.from(a.querySelectorAll('svg'));
            const ariaTexts = svgs.map(s => (s.getAttribute('aria-label') || '') + ' ' + (s.querySelector('title')?.textContent || '')).join(' ').toLowerCase();
            if (kind === 'reel' || ariaTexts.includes('clip') || ariaTexts.includes('reel') || ariaTexts.includes('video')) {
                postType = 'REEL';
            } else if (ariaTexts.includes('carousel') || ariaTexts.includes('slide')) {
                postType = 'CAROUSEL';
            }

            const img = a.querySelector('img');
            const thumb = img ? (img.getAttribute('src') || '') : '';
            const alt = img ? (img.getAttribute('alt') || '') : '';
            const text = (a.innerText || '').trim();
            results.push({ code, kind, postType, thumb, alt, text });
            if (results.length >= maxItems) break;
        }
        return results;
    }
    """
    try:
        items = page.evaluate(script, limit + 10) or []
    except Exception:
        return []

    parsed = []
    for item in items:
        code = item.get("code")
        if not code:
            continue
        post_type = item.get("postType", "POST")
        url_segment = "reel" if post_type == "REEL" or item.get("kind") == "reel" else "p"
        views = parse_compact_number(item.get("text"))
        parsed.append(
            {
                "reel_id": code,
                "reel_url": f"https://www.instagram.com/{url_segment}/{code}/",
                "post_type": post_type,
                "thumbnail_url": item.get("thumb") or None,
                "video_url": None,
                "media_items": [],
                "caption": item.get("alt") or None,
                "posted_at": None,
                "views": views,
                "likes": 0,
                "comments": 0,
            }
        )
    return parsed


def _enrich_post_from_page(page: Page, post: dict) -> dict:
    """Visit an individual post/reel briefly if metrics or carousel slides are missing."""
    try:
        captured: Dict[str, dict] = {}
        meta_holder: dict = {}

        def on_resp(resp: Response) -> None:
            url = resp.url
            if any(k in url for k in ("graphql", "api/v1/media/", "clips")):
                try:
                    if "json" in (resp.headers.get("content-type") or "").lower():
                        _walk_json_for_posts(resp.json(), captured, meta_holder)
                except Exception:
                    pass

        page.on("response", on_resp)
        page.goto(post["reel_url"], wait_until="domcontentloaded", timeout=25000)
        time.sleep(random.uniform(1.6, 2.6))

        code = post["reel_id"]
        if code in captured:
            c = captured[code]
            post["views"] = max(post["views"], c.get("views", 0))
            post["likes"] = max(post["likes"], c.get("likes", 0))
            post["comments"] = max(post["comments"], c.get("comments", 0))
            post["caption"] = post["caption"] or c.get("caption")
            post["thumbnail_url"] = post["thumbnail_url"] or c.get("thumbnail_url")
            post["video_url"] = post.get("video_url") or c.get("video_url")
            post["posted_at"] = post["posted_at"] or c.get("posted_at")
            if c.get("media_items") and len(c["media_items"]) > len(post.get("media_items") or []):
                post["media_items"] = c["media_items"]
            if c.get("post_type") in ("REEL", "CAROUSEL"):
                post["post_type"] = c["post_type"]

        if post["likes"] == 0 and post["comments"] == 0:
            og_desc = page.evaluate(
                "() => document.querySelector('meta[property=\"og:description\"]')?.getAttribute('content') || ''"
            )
            if og_desc:
                like_m = re.search(r"([\d.,]+[KMB]?)\s+likes?", og_desc, re.I)
                comm_m = re.search(r"([\d.,]+[KMB]?)\s+comments?", og_desc, re.I)
                if like_m:
                    post["likes"] = parse_compact_number(like_m.group(1))
                if comm_m:
                    post["comments"] = parse_compact_number(comm_m.group(1))
                if not post["caption"] and ":" in og_desc:
                    post["caption"] = og_desc.split(":", 1)[1].strip().strip('"')

        page.remove_listener("response", on_resp)
    except Exception as exc:
        logger.debug("Could not enrich post %s: %s", post.get("reel_id"), exc)
    return post


def _download_image(url: Optional[str], dest: Path, page: Optional[Page] = None) -> Optional[str]:
    """Download an image locally so Instagram CDN links never expire."""
    if not url:
        return None
    ensure_data_dirs()
    try:
        if page is not None:
            resp = page.request.get(url, timeout=15000)
            if resp.ok:
                data = resp.body()
                if len(data) > 500:
                    dest.write_bytes(data)
                    return dest.name
    except Exception:
        pass

    try:
        with httpx.Client(timeout=15.0, follow_redirects=True) as client:
            r = client.get(
                url,
                headers={
                    "User-Agent": (
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                    ),
                    "Referer": "https://www.instagram.com/",
                },
            )
            if r.status_code == 200 and len(r.content) > 500:
                dest.write_bytes(r.content)
                return dest.name
    except Exception as exc:
        logger.debug("Thumbnail download failed for %s: %s", url, exc)

    return dest.name if dest.exists() else None


def scrape_creator_reels_sync(username: str, limit: int = 12) -> Tuple[dict, List[dict]]:
    """
    Synchronously scrape up to `limit` latest posts (Reels, Static Posts, Carousels)
    including carousel slides and video URLs using Playwright.
    """
    ensure_data_dirs()
    limit = max(1, min(200, int(limit)))
    captured_posts: Dict[str, dict] = {}
    profile_meta: dict = {"display_name": None, "avatar_url": None, "avatar_local": None}
    profile_url = f"https://www.instagram.com/{username}/"
    reels_url = f"https://www.instagram.com/{username}/reels/"

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=[
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox",
                "--disable-dev-shm-usage",
            ],
        )
        context_kwargs: dict = {
            "viewport": {"width": 1366, "height": 900},
            "locale": "en-US",
            "user_agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/131.0.0.0 Safari/537.36"
            ),
        }
        if IG_SESSION_PATH.exists():
            context_kwargs["storage_state"] = str(IG_SESSION_PATH)

        context = browser.new_context(**context_kwargs)
        context.add_init_script(
            "Object.defineProperty(navigator, 'webdriver', {get: () => undefined});"
        )
        page = context.new_page()

        def handle_response(resp: Response) -> None:
            url = resp.url
            if any(
                token in url
                for token in (
                    "clips/user",
                    "graphql",
                    "web_profile_info",
                    "feed/user",
                    "api/v1/users",
                )
            ):
                try:
                    ct = resp.headers.get("content-type", "")
                    if "json" in ct.lower() or "javascript" in ct.lower():
                        payload = resp.json()
                        _walk_json_for_posts(payload, captured_posts, profile_meta)
                except Exception:
                    pass

        page.on("response", handle_response)

        try:
            logger.info("Navigating to %s (target: %s posts)", profile_url, limit)
            page.goto(profile_url, wait_until="domcontentloaded", timeout=45000)
            time.sleep(random.uniform(2.5, 3.8))
            _dismiss_popups(page)

            if "/accounts/login" in page.url:
                raise RuntimeError(
                    "Instagram redirected to a login wall. Save your sessionid cookie in Settings."
                )

            _human_scroll_to_target(page, captured_posts, limit)

            try:
                script_texts = page.evaluate(
                    """() => Array.from(document.querySelectorAll('script[type="application/json"]')).map(s => s.textContent)"""
                )
                for txt in script_texts or []:
                    if txt and ("play_count" in txt or "clips" in txt or "shortcode" in txt or "media_type" in txt):
                        try:
                            _walk_json_for_posts(json.loads(txt), captured_posts, profile_meta)
                        except Exception:
                            pass
            except Exception:
                pass

            dom_posts = _extract_dom_posts(page, limit)

            try:
                page.goto(reels_url, wait_until="domcontentloaded", timeout=35000)
                time.sleep(random.uniform(2.0, 3.0))
                _human_scroll_to_target(page, captured_posts, min(limit, 24))
                dom_reels_tab = _extract_dom_posts(page, min(limit, 24))
                for dr in dom_reels_tab:
                    code = dr["reel_id"]
                    if code in captured_posts:
                        captured_posts[code]["views"] = max(
                            captured_posts[code].get("views", 0), dr.get("views", 0)
                        )
                        if captured_posts[code].get("post_type") == "POST":
                            captured_posts[code]["post_type"] = "REEL"
            except Exception as exc:
                logger.debug("Optional /reels/ tab enrichment skipped for @%s: %s", username, exc)

            ordered_posts: List[dict] = []
            seen_codes = set()

            for dom_item in dom_posts:
                code = dom_item["reel_id"]
                if code in seen_codes:
                    continue
                seen_codes.add(code)
                net_item = captured_posts.get(code, {})
                post_type = net_item.get("post_type") or dom_item.get("post_type") or "POST"
                url_segment = "reel" if post_type == "REEL" else "p"
                ordered_posts.append(
                    {
                        "reel_id": code,
                        "reel_url": f"https://www.instagram.com/{url_segment}/{code}/",
                        "post_type": post_type,
                        "thumbnail_url": net_item.get("thumbnail_url") or dom_item.get("thumbnail_url"),
                        "video_url": net_item.get("video_url"),
                        "media_items": net_item.get("media_items") or [],
                        "caption": net_item.get("caption") or dom_item.get("caption"),
                        "posted_at": net_item.get("posted_at"),
                        "views": max(net_item.get("views", 0), dom_item.get("views", 0)),
                        "likes": net_item.get("likes", 0),
                        "comments": net_item.get("comments", 0),
                    }
                )

            for code, net_item in captured_posts.items():
                if code not in seen_codes:
                    seen_codes.add(code)
                    ordered_posts.append(net_item)

            latest_posts = ordered_posts[:limit]

            if not profile_meta.get("display_name"):
                try:
                    title = page.title() or ""
                    if "(" in title:
                        profile_meta["display_name"] = title.split("(")[0].strip()
                except Exception:
                    pass

            if profile_meta.get("avatar_url"):
                profile_meta["avatar_local"] = _download_image(
                    profile_meta["avatar_url"],
                    THUMBNAILS_DIR / f"avatar_{username}.jpg",
                    page=page,
                )

            enriched_visits = 0
            for post in latest_posts:
                needs_slides = (
                    post.get("post_type") == "CAROUSEL"
                    and len(post.get("media_items") or []) <= 1
                )
                if ((post["likes"] == 0 and post["comments"] == 0) or needs_slides) and enriched_visits < 8:
                    _enrich_post_from_page(page, post)
                    enriched_visits += 1

                # Download main thumbnail locally
                local_thumb = _download_image(
                    post.get("thumbnail_url"),
                    THUMBNAILS_DIR / f"{post['reel_id']}.jpg",
                    page=page,
                )
                post["local_thumbnail"] = local_thumb

                # Download carousel slide thumbnails locally so all slides load offline
                saved_media_items: List[dict] = []
                raw_items = post.get("media_items") or []
                for idx, m_item in enumerate(raw_items):
                    slide_type = m_item.get("type", "image")
                    thumb_src = m_item.get("thumb_url") or (
                        m_item.get("remote_url") if slide_type == "image" else None
                    )
                    slide_local_img = _download_image(
                        thumb_src,
                        THUMBNAILS_DIR / f"{post['reel_id']}_slide_{idx}.jpg",
                        page=page,
                    )
                    saved_media_items.append(
                        {
                            "type": slide_type,
                            "local_file": slide_local_img,
                            "remote_url": m_item.get("remote_url"),
                        }
                    )

                if not saved_media_items and local_thumb:
                    saved_media_items.append(
                        {
                            "type": "video" if post.get("post_type") == "REEL" else "image",
                            "local_file": local_thumb,
                            "remote_url": post.get("video_url") or post.get("thumbnail_url"),
                        }
                    )
                post["media_items"] = saved_media_items

            return profile_meta, latest_posts
        finally:
            try:
                browser.close()
            except Exception:
                pass


def persist_creator_scrape(
    db: Session,
    creator: Creator,
    profile_meta: dict,
    scraped_posts: List[dict],
) -> Tuple[int, int]:
    """
    Save scraped posts (Reels, Static Posts, Carousels), compute creator median views
    & interaction baselines, outlier multipliers, engagement rates, and MetricSnapshots.
    """
    now = datetime.now(timezone.utc)

    if profile_meta.get("display_name"):
        creator.display_name = profile_meta["display_name"]
    if profile_meta.get("avatar_local"):
        creator.avatar_local = profile_meta["avatar_local"]

    updated_objs: List[Reel] = []

    for item in scraped_posts:
        code = item["reel_id"]
        post_type = item.get("post_type") or "REEL"
        views = max(0, int(item.get("views") or 0))
        likes = max(0, int(item.get("likes") or 0))
        comments = max(0, int(item.get("comments") or 0))
        eng_rate = round(((likes + comments) / views) * 100.0, 2) if views > 0 else 0.0
        media_json = json.dumps(item.get("media_items") or [], ensure_ascii=False)

        reel = db.query(Reel).filter(Reel.reel_id == code).first()
        if reel is None:
            reel = Reel(
                creator_id=creator.id,
                archived_username=creator.username,
                archived_niche=creator.niche,
                reel_id=code,
                reel_url=item["reel_url"],
                post_type=post_type,
                thumbnail_url=item.get("thumbnail_url"),
                local_thumbnail=item.get("local_thumbnail"),
                video_url=item.get("video_url"),
                media_items_json=media_json,
                caption=item.get("caption"),
                posted_at=item.get("posted_at"),
                views=views,
                likes=likes,
                comments=comments,
                engagement_rate=eng_rate,
                outlier_score=1.0,
                status="NORMAL",
                last_scraped_at=now,
            )
            db.add(reel)
            db.flush()
        else:
            reel.creator_id = creator.id
            reel.archived_username = creator.username
            reel.archived_niche = creator.niche
            reel.post_type = post_type
            reel.reel_url = item["reel_url"]
            if item.get("thumbnail_url"):
                reel.thumbnail_url = item["thumbnail_url"]
            if item.get("local_thumbnail"):
                reel.local_thumbnail = item["local_thumbnail"]
            if item.get("video_url"):
                reel.video_url = item["video_url"]
            if item.get("media_items"):
                reel.media_items_json = media_json
            if item.get("caption"):
                reel.caption = item["caption"]
            if item.get("posted_at"):
                reel.posted_at = item["posted_at"]
            reel.views = max(views, reel.views) if views == 0 else views
            reel.likes = max(likes, reel.likes) if likes == 0 else likes
            reel.comments = max(comments, reel.comments) if comments == 0 else comments
            reel.engagement_rate = (
                round(((reel.likes + reel.comments) / reel.views) * 100.0, 2)
                if reel.views > 0
                else 0.0
            )
            reel.last_scraped_at = now

        updated_objs.append(reel)

    db.flush()

    all_creator_posts = db.query(Reel).filter(Reel.creator_id == creator.id).all()
    view_samples = [r.views for r in all_creator_posts if r.views > 0]
    median_views = float(statistics.median(view_samples)) if view_samples else 0.0

    interaction_samples = [
        (r.likes + r.comments)
        for r in all_creator_posts
        if (r.likes + r.comments) > 0 and r.views == 0
    ]
    if not interaction_samples:
        interaction_samples = [
            (r.likes + r.comments)
            for r in all_creator_posts
            if (r.likes + r.comments) > 0
        ]
    median_interactions = (
        float(statistics.median(interaction_samples)) if interaction_samples else 0.0
    )

    creator.median_views = round(median_views, 2)
    creator.last_synced_at = now

    viral_count = 0
    for r in all_creator_posts:
        if r.views > 0 and median_views > 0:
            score = round(r.views / median_views, 2)
        elif median_interactions > 0 and (r.likes + r.comments) > 0:
            score = round((r.likes + r.comments) / median_interactions, 2)
        else:
            score = 1.0

        r.outlier_score = score
        if score >= 2.0:
            r.status = "VIRAL"
            viral_count += 1
        elif score >= 1.5:
            r.status = "TRENDING"
        else:
            r.status = "NORMAL"

    for r in updated_objs:
        snap = MetricSnapshot(
            reel_db_id=r.id,
            views=r.views,
            likes=r.likes,
            comments=r.comments,
            engagement_rate=r.engagement_rate,
            outlier_score=r.outlier_score,
            recorded_at=now,
        )
        db.add(snap)

    db.commit()
    return len(updated_objs), viral_count


def random_inter_profile_delay() -> float:
    """Randomized 8–15 second delay between scraping different profiles."""
    delay = random.uniform(8.0, 15.0)
    logger.info("Sleeping %.2fs before next creator profile...", delay)
    time.sleep(delay)
    return delay
