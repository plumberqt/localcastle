import logging
import uuid
from pathlib import Path
from typing import Optional

import httpx
import yt_dlp

from app.config import MEDIA_DIR, ensure_data_dirs
from app.services.ig_session import export_netscape_cookies

logger = logging.getLogger(__name__)


def ensure_video_cached_sync(
    reel_id: str,
    reel_url: str,
    remote_video_url: Optional[str] = None,
    slide_index: Optional[int] = None,
) -> Path:
    """
    Return local cached MP4 path in data/media/, downloading via remote_video_url
    or yt-dlp (with session cookies) on first play.
    """
    ensure_data_dirs()
    suffix = f"_slide_{slide_index}" if slide_index is not None else ""
    target_path = MEDIA_DIR / f"{reel_id}{suffix}.mp4"

    if target_path.exists() and target_path.stat().st_size > 10_000:
        return target_path

    # 1) Fast direct download if we already captured a fresh CDN video_url
    if remote_video_url:
        try:
            with httpx.Client(timeout=25.0, follow_redirects=True) as client:
                resp = client.get(
                    remote_video_url,
                    headers={
                        "User-Agent": (
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                        ),
                        "Referer": "https://www.instagram.com/",
                    },
                )
                if resp.status_code == 200 and len(resp.content) > 10_000:
                    target_path.write_bytes(resp.content)
                    return target_path
        except Exception as exc:
            logger.debug("Direct CDN video download failed for %s: %s", reel_id, exc)

    # 2) Fallback: yt-dlp with optional saved Instagram cookies
    token = uuid.uuid4().hex[:8]
    cookie_path = MEDIA_DIR / f"cookies_{token}.txt"
    has_cookies = export_netscape_cookies(cookie_path)
    if not has_cookies:
        cookie_path = None

    out_template = str(MEDIA_DIR / f"{reel_id}{suffix}_{token}.%(ext)s")

    def run_ydl(use_cookies: bool) -> Path:
        ydl_opts = {
            "format": "best[ext=mp4]/mp4/best",
            "outtmpl": out_template,
            "quiet": True,
            "no_warnings": True,
            "noplaylist": True,
            "retries": 2,
            "http_headers": {
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                ),
            },
        }
        if use_cookies and cookie_path and cookie_path.exists():
            ydl_opts["cookiefile"] = str(cookie_path)

        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(reel_url, download=True)
            if slide_index is not None and isinstance(info.get("entries"), list):
                entries = info["entries"]
                if 0 <= slide_index < len(entries):
                    fn = Path(ydl.prepare_filename(entries[slide_index]))
                    if fn.exists():
                        return fn
            fn = Path(ydl.prepare_filename(info))
            if fn.exists():
                return fn

        matches = sorted(MEDIA_DIR.glob(f"{reel_id}{suffix}_{token}*"))
        if matches:
            return matches[0]
        raise FileNotFoundError("yt-dlp could not download playable video.")

    try:
        try:
            downloaded = run_ydl(use_cookies=bool(cookie_path))
        except Exception:
            if cookie_path:
                downloaded = run_ydl(use_cookies=False)
            else:
                raise
        downloaded.replace(target_path)
        return target_path
    finally:
        if cookie_path and cookie_path.exists():
            cookie_path.unlink(missing_ok=True)
        for leftover in MEDIA_DIR.glob(f"{reel_id}{suffix}_{token}*"):
            if leftover != target_path:
                leftover.unlink(missing_ok=True)
