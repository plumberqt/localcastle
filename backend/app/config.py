import os
import socket
from pathlib import Path

# Root project directory (Sandcastle-Local/)
BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = BASE_DIR / "data"
THUMBNAILS_DIR = DATA_DIR / "thumbnails"
TEMP_AUDIO_DIR = DATA_DIR / "temp_audio"
DB_PATH = DATA_DIR / "sandcastle_local.db"
IG_SESSION_PATH = DATA_DIR / "ig_session.json"
SETTINGS_PATH = DATA_DIR / "app_settings.json"

DEFAULT_WHISPER_MODEL = os.environ.get("WHISPER_MODEL", "base")
DEFAULT_POSTS_PER_CREATOR = int(os.environ.get("POSTS_PER_CREATOR", "12"))
BACKEND_PORT = int(os.environ.get("BACKEND_PORT", "8000"))
FRONTEND_PORT = int(os.environ.get("FRONTEND_PORT", "3000"))


def ensure_data_dirs() -> None:
    """Create persistent local data directories automatically."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    THUMBNAILS_DIR.mkdir(parents=True, exist_ok=True)
    TEMP_AUDIO_DIR.mkdir(parents=True, exist_ok=True)


def get_local_ip() -> str:
    """Detect the machine's active LAN / Wi-Fi IPv4 address."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.settimeout(0.5)
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except Exception:
        pass

    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127."):
                return ip
    except Exception:
        pass

    return "127.0.0.1"
