# LocalCastle 🏰

> **The Best Free, 100% Local & Open-Source Alternative to Sandcastle AI** — Track Instagram creators, detect viral outlier Reels/Posts/Carousels, play full videos & carousel slides directly in your browser, analyze performance in a Google Search Console-style dashboard, and keep 100% ownership of your fetched data.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](#license)
[![100% Free & Local](https://img.shields.io/badge/Cost-%240%20Forever-black)](#why-localcastle-is-better-than-sandcastle-ai)
[![Playable Media](https://img.shields.io/badge/Media-Inline%20Video%20%26%20Carousels-black)](#core-features)

---

## Why LocalCastle Is Better Than Sandcastle AI

Paid creator-research SaaS platforms like **Sandcastle AI** charge monthly subscriptions, restrict how many creators or posts you can track, run on remote clouds, and lock your saved swipe files behind a paywall. **LocalCastle** gives you full control on your own hardware for **$0 forever**:

| Feature | Sandcastle AI (Paid SaaS) | **LocalCastle (100% Free & Local)** |
|---|---|---|
| **Pricing** | Monthly subscription / tier limits | **100% Free & Open Source** (no API keys, no subscriptions) |
| **Data Ownership** | Stored on third-party cloud servers | **100% Local SQLite (`data/sandcastle_local.db`), local thumbnails & cached MP4s** — never expires |
| **Creator & Data Control** | Removing a creator loses access | **Choose when removing a creator:** keep their fetched posts locally OR delete all their data & media files |
| **Post Limit per Creator** | Fixed platform limits | **Self-choose `1–200` posts per creator** (global default + per-creator override) |
| **Content Types** | Reels-focused | **Reels (Videos) + Static Posts + Carousels** with dedicated filter tabs |
| **In-App Media Playback** | External / cropped previews | **Full-size unfaded previews, inline playable Reels (HTTP Range MP4), and swipeable Carousel slides** |
| **Viral Outlier Detection** | Basic multiplier | **Smart Multiplier (`2.0x+` VIRAL, `1.5x+` TRENDING)** using median views for Reels & median interactions for Static/Carousels + historical velocity snapshots |
| **Creators Analytics** | Basic list | **Google Search Console-style Performance Dashboard** (24h/7d/28d/3m/6m/All, multi-line chart, Views/Likes/Comments/Eng% filters, CSV export) |
| **Mobile Access** | Cloud login | **Built-in LAN / Wi-Fi Binding (`0.0.0.0`)** — open on your phone over local Wi-Fi |
| **UI Theme** | Fixed | **Crisp Black & White Monochrome** with **1-click Light & Dark Mode** |

---

## Core Features

### 1. Multi-Format Creator Radar (`Reels`, `Static Posts`, `Carousels`)
- Track any Instagram creator by **Profile URL** or **`@username`** with custom **Niche Tags** (`Tech`, `Finance`, `Fitness`, `AI`, `Business`, etc.).
- Choose exactly how many latest posts to extract (**1 to 200**) globally in Settings or per-creator.
- Automatically downloads thumbnails and **all Carousel slides** locally to `data/thumbnails/` so Instagram CDN links never expire.
- Dedicated tabs on the **Radar Feed**: **All Content | Reels | Static Posts | Carousels**, plus sorting by **Viral Multiplier**, **Most Views**, **Most Likes**, **Most Comments**, **Engagement Rate**, and **Newest**.

### 2. Full-Size Unfaded Media & Playable Videos Inside Dashboard
- **Zero crop / zero bottom fade:** Media renders in full natural proportions with clean header bars.
- **Playable Reels:** Play any Reel inline right inside its card or in the **Full Media Viewer** modal (powered by on-demand local MP4 caching in `data/media/` and HTTP `206` Range streaming).
- **Swipeable Carousels & Full Static Posts:** Flip through every Carousel slide (`1 / N`) directly on the card or in the full lightbox viewer with keyboard navigation (`←` / `→`).

### 3. Complete Data Control (Keep or Delete Fetched Data)
- When removing a creator, choose between:
  1. **Remove Creator Only (Keep Fetched Data):** Stops scraping that creator while preserving all their fetched posts, thumbnails, and Saved Vault items.
  2. **Remove Creator & Delete All Fetched Data:** Permanently wipes the creator and all their fetched posts/media.
- Manage preserved datasets anytime under **Creators → Preserved Data from Removed Creators**, or delete individual posts directly from any card.

### 4. Google Search Console-Style Creators Performance Dashboard
- Built directly around GSC's Performance workflow, adapted for Instagram creators:
  - **Timeframes:** `24 hours`, `7 days`, `28 days`, `3 months`, `6 months`, `All time`.
  - **4 Toggleable KPI Cards + Multi-Line Interactive Chart:** **Total Views**, **Total Likes**, **Total Comments**, and **Avg Engagement %** plotted across `Daily`, `Weekly`, or `Monthly` buckets.
  - **Granular Filters (`+ Add filter`):** Filter by `@username`, Content Type (`Reels` / `Static Posts` / `Carousels`), Niche, **Min Views**, **Min Likes**, **Min Comments**, and Viral status.
  - **Breakdown Tabs:** `CREATORS` (click any username to filter the chart), `TOP POSTS`, `CONTENT TYPES`, `NICHES`, and `DAYS`, plus **1-click CSV Export**.

### 5. Saved Vault & Historical Velocity
- **Bookmark / Save Permanently** any Reel, Static Post, or Carousel into your **Saved Vault** tab with full playback & slide viewing.
- Every scrape records a timestamped `MetricSnapshot` so you can inspect a post's **Viral Velocity** growth over time.

### 6. Safe Session Connection & Smart Auto-Scheduler
- Connect a burner Instagram account in **Settings** via:
  1. **Quick `sessionid` Cookie Paste** (fastest — verifies & saves locally in `data/ig_session.json`, 1-click **Disconnect** anytime),
  2. **Direct ID & Password Login** (never saves your password to disk), or
  3. **Visible Chromium Window Login** (for 2FA/checkpoints).
- Includes **randomized 8–15 second delays** between profiles and human-like scrolling.
- Built-in **APScheduler** runs an automatic sync every 24 hours, plus a **1-minute catch-up sync on startup** if >24 hours elapsed while your PC was off.

---

## Tech Stack

- **Backend:** Python 3.10+, FastAPI, Uvicorn, SQLAlchemy (SQLite WAL), APScheduler, Playwright, yt-dlp, httpx
- **Frontend:** Next.js 15 (App Router), React 19, Tailwind CSS v4, Lucide Icons
- **Local Persistence:** Everything stored locally in `data/` (`sandcastle_local.db`, `thumbnails/`, `media/`, `ig_session.json`, `app_settings.json`)

---

## Setup & Installation

### Prerequisites
- **Python 3.10+** (with `pip` and `venv`)
- **Node.js 18+** (with `npm`)

### Option A: One-Click Setup (Recommended)

#### Windows
1. Clone or download this repository:
   ```bash
   git clone https://github.com/plumberqt/localcastle.git
   cd localcastle
   ```
2. Double-click **`setup.bat`** (or run it in terminal). It automatically creates `backend/.venv`, installs Python packages, installs Playwright Chromium, installs Node modules, and builds the Next.js frontend.
3. Double-click **`start_app.bat`** to launch both servers (`0.0.0.0:8000` and `0.0.0.0:3000`).
4. Double-click **`stop_app.bat`** anytime to shut down both servers cleanly without losing your local data.

#### macOS / Linux
```bash
git clone https://github.com/plumberqt/localcastle.git
cd localcastle
chmod +x setup.sh start_app.sh stop_app.sh
./setup.sh
./start_app.sh
# To stop servers anytime: ./stop_app.sh
```

### Option B: Manual Setup

```bash
# 1. Backend
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium

# 2. Frontend
cd ../frontend
npm install
npm run build
```

Then start both servers:
```bash
# Terminal 1 (Backend on 0.0.0.0:8000)
cd backend
.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# Terminal 2 (Frontend on 0.0.0.0:3000)
cd frontend
npm run start
```

---

## How to Use LocalCastle

1. **Open the Dashboard:**
   - On your PC: `http://localhost:3000`
   - On your Phone/Tablet (same Wi-Fi): `http://<YOUR_LOCAL_IP>:3000` (displayed in the top bar & terminal).
2. **Connect a Burner Instagram Session (Recommended):**
   - Go to **Settings → Instagram Session Connection**.
   - Log into a secondary/burner Instagram account in Chrome, press `F12` → **Application** → **Cookies** → `https://www.instagram.com`, copy the `sessionid` value, paste it into LocalCastle, and click **Verify & Save Session ID**.
   - *(You can remove/disconnect your cookie anytime with one click, or use the ID/Password or Browser Window options).*
3. **Choose Your Extraction Settings & Theme:**
   - In **Settings**, set **Posts to Extract per Creator** (e.g. `12`, `24`, `50`).
   - Toggle **Light / Dark** monochrome mode anytime from the top bar.
4. **Add Creators & Sync:**
   - Click **Add Creator**, enter an Instagram profile URL or `@username`, assign a **Niche Tag**, and optionally set a custom post count.
   - Click **Sync All Now** (or let the 24h auto-scheduler run automatically).
5. **Explore, Play & Analyze:**
   - Filter the **Radar Feed** by **Reels / Static Posts / Carousels**, **Niche**, **Viral Only (2x+)**, or **Sort by Views/Likes/Comments/Multiplier**.
   - Play Reels directly on cards or open the **Full Media Viewer** to watch videos, inspect full-size static posts, and swipe through Carousel slides.
   - Open the **Creators Dashboard** tab to compare creators, content formats, daily/weekly/monthly trends, and export CSV reports.

---

## Portability Across Laptops
LocalCastle has zero cloud dependencies or hardcoded machine paths. To move your setup and all saved data to another computer:
1. Copy the `localcastle` folder (include `data/` to keep your SQLite database, thumbnails, and cached videos; skip `backend/.venv`, `frontend/node_modules`, and `frontend/.next`).
2. Run `setup.bat` (Windows) or `./setup.sh` (Mac/Linux) once, then launch with `start_app.bat` or `./start_app.sh`.

---

## License
MIT License — free for personal and commercial research workflows.
