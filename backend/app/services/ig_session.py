import json
import logging
import os
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from playwright.sync_api import sync_playwright

from app.config import IG_SESSION_PATH, ensure_data_dirs

logger = logging.getLogger(__name__)


class IGSessionManager:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._login_in_progress = False
        self._status_message = "Idle"
        self._cancel_requested = False
        self._proc: Optional[subprocess.Popen] = None

    def get_status(self) -> dict:
        ensure_data_dirs()
        exists = IG_SESSION_PATH.exists()
        connected = False
        last_updated: Optional[datetime] = None

        if exists:
            try:
                stat = IG_SESSION_PATH.stat()
                last_updated = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc)
                data = json.loads(IG_SESSION_PATH.read_text(encoding="utf-8"))
                cookies = data.get("cookies", [])
                connected = any(
                    c.get("name") == "sessionid" and bool(c.get("value"))
                    for c in cookies
                )
            except Exception as exc:
                logger.warning("Failed to inspect ig_session.json: %s", exc)

        if self._login_in_progress:
            msg = self._status_message
        elif connected:
            msg = "Burner Instagram session active and saved locally."
        elif exists:
            msg = "Session file exists, but no active sessionid cookie was found. Please reconnect."
        else:
            msg = "Not connected. Log in with your burner ID & password or open the browser window."

        return {
            "connected": connected,
            "login_in_progress": self._login_in_progress,
            "session_file_exists": exists,
            "last_updated": last_updated,
            "message": msg,
        }

    def start_login_browser(self) -> dict:
        with self._lock:
            if self._login_in_progress:
                return {"started": False, "message": "Login process is already running."}
            self._login_in_progress = True
            self._cancel_requested = False
            self._status_message = "Opening browser window for Instagram login..."

        thread = threading.Thread(target=self._run_visible_login_subprocess, daemon=True)
        thread.start()
        return {
            "started": True,
            "message": "Browser opening on PC. Log in to your burner Instagram account; session saves automatically.",
        }

    def cancel_login(self) -> None:
        self._cancel_requested = True
        proc = self._proc
        if proc and proc.poll() is None:
            try:
                proc.terminate()
            except Exception:
                pass
        with self._lock:
            self._login_in_progress = False
            self._status_message = "Login cancelled."

    def clear_session(self) -> None:
        if IG_SESSION_PATH.exists():
            IG_SESSION_PATH.unlink()

    def save_session_id(self, raw_session_id: str, verify: bool = True) -> dict:
        """
        Save a user-supplied Instagram `sessionid` cookie directly into Playwright's
        storage_state format (`data/ig_session.json`) so all scrapes & yt-dlp use it immediately.
        """
        ensure_data_dirs()
        cleaned = raw_session_id.strip().strip('"').strip("'")
        if cleaned.lower().startswith("sessionid="):
            cleaned = cleaned.split("=", 1)[1].strip()
        if ";" in cleaned:
            cleaned = cleaned.split(";", 1)[0].strip()

        if len(cleaned) < 10 or " " in cleaned:
            return {
                "success": False,
                "verified": False,
                "message": "Invalid sessionid format. Paste only the value of Instagram's 'sessionid' cookie.",
            }

        # Extract numeric ds_user_id prefix if present (e.g. "123456789%3A..." or "123456789:...")
        ds_user_id = ""
        decoded_prefix = cleaned.replace("%3A", ":").replace("%3a", ":")
        if ":" in decoded_prefix:
            first_part = decoded_prefix.split(":", 1)[0]
            if first_part.isdigit():
                ds_user_id = first_part

        verified = False
        verify_note = ""
        if verify:
            try:
                import httpx

                cookie_header = f"sessionid={cleaned}"
                if ds_user_id:
                    cookie_header += f"; ds_user_id={ds_user_id}"

                with httpx.Client(timeout=12.0, follow_redirects=False) as client:
                    resp = client.get(
                        "https://www.instagram.com/accounts/edit/",
                        headers={
                            "Cookie": cookie_header,
                            "User-Agent": (
                                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                            ),
                        },
                    )
                    location = (resp.headers.get("location") or "").lower()
                    if resp.status_code in (301, 302) and "/accounts/login" in location:
                        return {
                            "success": False,
                            "verified": False,
                            "message": "This sessionid is expired or invalid (Instagram redirected to login). Copy a fresh sessionid from your browser.",
                        }
                    if resp.status_code == 200:
                        verified = True
                    else:
                        verify_note = f" (Saved; Instagram returned HTTP {resp.status_code} during check)"
            except Exception as exc:
                logger.warning("Session ID verification skipped/error: %s", exc)
                verify_note = " (Saved locally; live check skipped)"

        expires_ts = int(time.time()) + 365 * 24 * 3600
        cookies = [
            {
                "name": "sessionid",
                "value": cleaned,
                "domain": ".instagram.com",
                "path": "/",
                "expires": expires_ts,
                "httpOnly": True,
                "secure": True,
                "sameSite": "None",
            }
        ]
        if ds_user_id:
            cookies.append(
                {
                    "name": "ds_user_id",
                    "value": ds_user_id,
                    "domain": ".instagram.com",
                    "path": "/",
                    "expires": expires_ts,
                    "httpOnly": False,
                    "secure": True,
                    "sameSite": "None",
                }
            )

        storage_state = {"cookies": cookies, "origins": []}
        IG_SESSION_PATH.write_text(json.dumps(storage_state, indent=2), encoding="utf-8")
        logger.info("Saved user-supplied Instagram sessionid to %s", IG_SESSION_PATH)

        msg = (
            "Session ID verified and saved locally! Ready to scrape Reels."
            if verified
            else f"Session ID saved locally!{verify_note}"
        )
        return {"success": True, "verified": verified, "message": msg}

    def login_with_credentials(self, username: str, password: str) -> dict:
        """
        Log in to Instagram via headless Playwright using provided burner ID & password,
        save storage_state to data/ig_session.json, and never persist the password.
        """
        with self._lock:
            if self._login_in_progress:
                return {"success": False, "message": "Another login flow is already in progress."}
            self._login_in_progress = True
            self._status_message = "Signing in to Instagram in background..."

        ensure_data_dirs()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(
                    headless=True,
                    args=[
                        "--disable-blink-features=AutomationControlled",
                        "--no-sandbox",
                        "--disable-dev-shm-usage",
                    ],
                )
                context = browser.new_context(
                    viewport={"width": 1280, "height": 840},
                    locale="en-US",
                    user_agent=(
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) "
                        "Chrome/131.0.0.0 Safari/537.36"
                    ),
                )
                context.add_init_script(
                    "Object.defineProperty(navigator, 'webdriver', {get: () => undefined});"
                )
                page = context.new_page()
                ajax_error: Optional[str] = None

                def on_login_response(resp) -> None:
                    nonlocal ajax_error
                    if "accounts/login/ajax" in resp.url:
                        try:
                            data = resp.json()
                            if data.get("authenticated") is False:
                                if data.get("user") is False:
                                    ajax_error = "The Instagram username you entered doesn't belong to an account. Please check your username."
                                else:
                                    ajax_error = data.get("message") or "Sorry, your password was incorrect. Please double-check your password."
                            elif data.get("status") == "fail" and data.get("message"):
                                ajax_error = str(data.get("message"))
                        except Exception:
                            pass

                page.on("response", on_login_response)
                try:
                    page.goto(
                        "https://www.instagram.com/accounts/login/",
                        wait_until="domcontentloaded",
                        timeout=45000,
                    )
                    time.sleep(2.0)

                    for sel in (
                        "button:has-text('Allow all cookies')",
                        "button:has-text('Allow essential and optional cookies')",
                        "button:has-text('Decline optional cookies')",
                    ):
                        try:
                            btn = page.locator(sel).first
                            if btn.is_visible(timeout=800):
                                btn.click(timeout=1500)
                                time.sleep(0.8)
                                break
                        except Exception:
                            pass

                    user_input = page.locator('input[name="username"], input[name="email"]').first
                    pass_input = page.locator('input[name="password"], input[name="pass"]').first
                    user_input.wait_for(state="visible", timeout=15000)

                    user_input.fill(username.strip())
                    time.sleep(0.4)
                    pass_input.fill(password)
                    time.sleep(0.4)

                    submit_btn = page.locator('button[type="submit"], div[role="button"]:has-text("Log in")').first
                    submit_btn.click(timeout=10000)

                    deadline = time.time() + 22
                    logged_in = False
                    while time.time() < deadline:
                        if ajax_error:
                            return {"success": False, "message": ajax_error}

                        cookies = context.cookies("https://www.instagram.com")
                        if any(c.get("name") == "sessionid" and bool(c.get("value")) for c in cookies):
                            logged_in = True
                            break

                        cur_url = page.url or ""
                        if "/two_factor" in cur_url or "/challenge" in cur_url or "/checkpoint" in cur_url:
                            return {
                                "success": False,
                                "message": (
                                    "Instagram requested 2FA / security verification for this account. "
                                    "Please use 'Open Browser Window' to complete the verification step once."
                                ),
                            }

                        try:
                            err_el = page.locator(
                                '#slfErrorAlert, [role="alert"], p:has-text("incorrect"), div:has-text("password was incorrect")'
                            ).first
                            if err_el.is_visible(timeout=200):
                                err_txt = (err_el.inner_text() or "").strip()
                                if err_txt and len(err_txt) < 300:
                                    return {"success": False, "message": err_txt}
                        except Exception:
                            pass

                        time.sleep(0.8)

                    if not logged_in:
                        return {
                            "success": False,
                            "message": (
                                "Login did not complete (Instagram may require 2FA or checkpoint). "
                                "Try 'Open Browser Window' to log in interactively."
                            ),
                        }

                    time.sleep(2.0)
                    context.storage_state(path=str(IG_SESSION_PATH))
                    logger.info("Saved Instagram session via credentials login to %s", IG_SESSION_PATH)
                    return {
                        "success": True,
                        "message": "Logged in! Burner Instagram session saved locally.",
                    }
                finally:
                    try:
                        browser.close()
                    except Exception:
                        pass
        except Exception as exc:
            logger.exception("Credentials login error: %s", exc)
            return {"success": False, "message": f"Login failed: {exc}"}
        finally:
            with self._lock:
                self._login_in_progress = False
                self._status_message = "Idle"

    def _run_visible_login_subprocess(self) -> None:
        """
        Spawn a separate visible subprocess with SW_SHOWNORMAL on Windows so the Chromium
        window is never hidden even if the backend server was started silently.
        """
        ensure_data_dirs()
        backend_dir = Path(__file__).resolve().parent.parent.parent
        helper_code = f"""
import time
from playwright.sync_api import sync_playwright

session_path = r"{str(IG_SESSION_PATH)}"
with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=False,
        args=["--disable-blink-features=AutomationControlled", "--no-sandbox", "--start-maximized"],
    )
    context = browser.new_context(
        no_viewport=True,
        user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    )
    page = context.new_page()
    page.goto("https://www.instagram.com/accounts/login/", wait_until="domcontentloaded", timeout=60000)
    try:
        page.bring_to_front()
    except Exception:
        pass
    deadline = time.time() + 300
    while time.time() < deadline:
        if not browser.is_connected() or page.is_closed():
            break
        cookies = context.cookies("https://www.instagram.com")
        has_session = any(c.get("name") == "sessionid" and bool(c.get("value")) for c in cookies)
        if has_session and "/accounts/login" not in (page.url or ""):
            time.sleep(2.5)
            context.storage_state(path=session_path)
            break
        time.sleep(1.5)
    try:
        browser.close()
    except Exception:
        pass
"""
        try:
            popen_kwargs: dict = {"cwd": str(backend_dir)}
            if os.name == "nt":
                si = subprocess.STARTUPINFO()
                si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
                si.wShowWindow = 1  # SW_SHOWNORMAL
                popen_kwargs["startupinfo"] = si
                popen_kwargs["creationflags"] = subprocess.CREATE_NEW_CONSOLE

            self._proc = subprocess.Popen(
                [sys.executable, "-c", helper_code],
                **popen_kwargs,
            )
            self._status_message = "Browser window opened — log in to Instagram to save session..."
            self._proc.wait(timeout=320)
        except Exception as exc:
            logger.exception("Visible login subprocess error: %s", exc)
            self._status_message = f"Login helper error: {exc}"
        finally:
            self._proc = None
            with self._lock:
                self._login_in_progress = False


def export_netscape_cookies(dest_path: Path) -> bool:
    """Export saved Playwright cookies to Netscape format for yt-dlp."""
    if not IG_SESSION_PATH.exists():
        return False
    try:
        data = json.loads(IG_SESSION_PATH.read_text(encoding="utf-8"))
        cookies = data.get("cookies", [])
        if not cookies:
            return False

        lines = ["# Netscape HTTP Cookie File\n"]
        for c in cookies:
            domain = c.get("domain", ".instagram.com")
            if "instagram" not in domain and "facebook" not in domain and "cdninstagram" not in domain:
                continue
            include_sub = "TRUE" if domain.startswith(".") else "FALSE"
            path = c.get("path", "/")
            secure = "TRUE" if c.get("secure", False) else "FALSE"
            expires = int(c.get("expires", 0) or 0)
            if expires < 0:
                expires = 0
            name = c.get("name", "")
            value = c.get("value", "")
            lines.append(f"{domain}\t{include_sub}\t{path}\t{secure}\t{expires}\t{name}\t{value}\n")

        dest_path.write_text("".join(lines), encoding="utf-8")
        return True
    except Exception as exc:
        logger.warning("Failed to export Netscape cookies: %s", exc)
        return False


session_manager = IGSessionManager()
