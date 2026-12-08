import json
from app.config import DEFAULT_POSTS_PER_CREATOR, SETTINGS_PATH, ensure_data_dirs


def _read_settings_file() -> dict:
    ensure_data_dirs()
    if SETTINGS_PATH.exists():
        try:
            return json.loads(SETTINGS_PATH.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def _write_settings_file(data: dict) -> None:
    ensure_data_dirs()
    SETTINGS_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")


def get_posts_per_creator() -> int:
    data = _read_settings_file()
    val = data.get("posts_per_creator", DEFAULT_POSTS_PER_CREATOR)
    try:
        return max(1, min(200, int(val)))
    except Exception:
        return 12


def set_posts_per_creator(count: int) -> int:
    num = max(1, min(200, int(count)))
    data = _read_settings_file()
    data["posts_per_creator"] = num
    _write_settings_file(data)
    return num
