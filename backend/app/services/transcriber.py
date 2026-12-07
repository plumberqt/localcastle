import json
import logging
import re
import threading
import uuid
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import av
import numpy as np
import yt_dlp
from faster_whisper import WhisperModel
from sqlalchemy.orm import Session

from app.config import (
    DEFAULT_POSTS_PER_CREATOR,
    DEFAULT_WHISPER_MODEL,
    SETTINGS_PATH,
    TEMP_AUDIO_DIR,
    ensure_data_dirs,
)
from app.models import Reel, SavedScript
from app.services.ig_session import export_netscape_cookies

logger = logging.getLogger(__name__)

_model_lock = threading.Lock()
_loaded_models: Dict[str, WhisperModel] = {}

VALID_SCRIPT_LANGUAGES = ("english", "hindi", "hinglish")

_DEVA_INITIAL_PROMPT = (
    "नमस्ते दोस्तों, आज हम इस इंस्टाग्राम रील में बिजनेस, प्रॉपर्टी, फाइनेंस, टेक और ग्रोथ "
    "के बारे में बात करेंगे। अगर आप भी आगे बढ़ना चाहते हैं तो इस वीडियो को पूरा देखें।"
)

# Pure-Python Devanagari -> readable Roman Hinglish transliteration tables
_DEVA_VOWELS = {
    "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
    "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
    "ऑ": "o", "ऍ": "e",
}
_DEVA_MATRAS = {
    "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo",
    "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
    "ॉ": "o", "ॅ": "e", "ं": "n", "ँ": "n", "ः": "h",
}
_DEVA_CONSONANTS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
    "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
    "ष": "sh", "स": "s", "ह": "h",
    "क़": "q", "ख़": "kh", "ग़": "gh", "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f",
    "क़": "q", "ख़": "kh", "ग़": "gh", "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f",
}
_DEVA_DIGITS = str.maketrans("०१२३४५६७८९।", "0123456789.")


def _devanagari_to_hinglish(text: str) -> str:
    """Transliterate Devanagari Hindi text into readable Roman Hinglish while keeping English intact."""
    text = text.translate(_DEVA_DIGITS)
    out: List[str] = []
    n = len(text)
    i = 0

    while i < n:
        ch = text[i]
        # Handle nukta combined characters (consonant + \u093c)
        if i + 1 < n and text[i + 1] == "\u093c" and (ch + "\u093c") in _DEVA_CONSONANTS:
            cons = _DEVA_CONSONANTS[ch + "\u093c"]
            i += 2
            nxt = text[i] if i < n else ""
            if nxt == "\u094d":  # virama (halant)
                out.append(cons)
                i += 1
            elif nxt in _DEVA_MATRAS:
                out.append(cons + _DEVA_MATRAS[nxt])
                i += 1
            else:
                # Inherent 'a' unless at end of word
                is_word_end = i >= n or not ("\u0900" <= nxt <= "\u097f")
                out.append(cons if is_word_end else cons + "a")
            continue

        if ch in _DEVA_CONSONANTS:
            cons = _DEVA_CONSONANTS[ch]
            i += 1
            nxt = text[i] if i < n else ""
            if nxt == "\u094d":  # halant suppresses inherent vowel
                out.append(cons)
                i += 1
            elif nxt in _DEVA_MATRAS:
                out.append(cons + _DEVA_MATRAS[nxt])
                i += 1
            else:
                is_word_end = i >= n or not ("\u0900" <= nxt <= "\u097f")
                out.append(cons if is_word_end else cons + "a")
        elif ch in _DEVA_VOWELS:
            out.append(_DEVA_VOWELS[ch])
            i += 1
        elif ch in _DEVA_MATRAS:
            out.append(_DEVA_MATRAS[ch])
            i += 1
        elif ch == "\u094d" or ch == "\u093c":
            i += 1
        else:
            out.append(ch)
            i += 1

    return re.sub(r"\s+", " ", "".join(out)).strip()


def _contains_arabic_urdu(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]", text))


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


def get_whisper_model_name() -> str:
    data = _read_settings_file()
    val = data.get("whisper_model", DEFAULT_WHISPER_MODEL)
    if val in ("base", "small"):
        return val
    return DEFAULT_WHISPER_MODEL if DEFAULT_WHISPER_MODEL in ("base", "small") else "base"


def set_whisper_model_name(model_name: str) -> str:
    if model_name not in ("base", "small"):
        raise ValueError("Whisper model must be 'base' or 'small'.")
    data = _read_settings_file()
    data["whisper_model"] = model_name
    _write_settings_file(data)
    return model_name


def get_script_language() -> str:
    data = _read_settings_file()
    val = str(data.get("script_language", "english")).lower()
    return val if val in VALID_SCRIPT_LANGUAGES else "english"


def set_script_language(lang: str) -> str:
    val = lang.lower().strip()
    if val not in VALID_SCRIPT_LANGUAGES:
        raise ValueError("Script language must be 'english', 'hindi', or 'hinglish'.")
    data = _read_settings_file()
    data["script_language"] = val
    _write_settings_file(data)
    return val


def get_posts_per_creator() -> int:
    data = _read_settings_file()
    val = data.get("posts_per_creator", DEFAULT_POSTS_PER_CREATOR)
    try:
        num = int(val)
        return max(1, min(200, num))
    except Exception:
        return 12


def set_posts_per_creator(count: int) -> int:
    num = max(1, min(200, int(count)))
    data = _read_settings_file()
    data["posts_per_creator"] = num
    _write_settings_file(data)
    return num


def _get_whisper_model(model_name: str) -> WhisperModel:
    with _model_lock:
        if model_name not in _loaded_models:
            logger.info("Loading faster-whisper '%s' model on CPU (int8)...", model_name)
            _loaded_models[model_name] = WhisperModel(
                model_name,
                device="cpu",
                compute_type="int8",
            )
        return _loaded_models[model_name]


def _decode_audio_to_float32(audio_path: Path) -> np.ndarray:
    """Decode audio/video media using PyAV directly into a 16kHz mono float32 waveform."""
    chunks: List[np.ndarray] = []
    with av.open(str(audio_path), mode="r") as container:
        audio_streams = [s for s in container.streams if s.type == "audio"]
        if not audio_streams:
            raise RuntimeError("This post does not contain an audio track.")
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        for frame in container.decode(audio=0):
            for resampled in resampler.resample(frame):
                arr = resampled.to_ndarray().reshape(-1)
                if arr.size > 0:
                    chunks.append(arr)
        for resampled in resampler.resample(None):
            arr = resampled.to_ndarray().reshape(-1)
            if arr.size > 0:
                chunks.append(arr)

    if not chunks:
        raise RuntimeError("Decoded audio stream is empty.")
    pcm = np.concatenate(chunks)
    return pcm.astype(np.float32) / 32768.0


def _download_temp_audio(reel_url: str, reel_id: str) -> Tuple[Path, Optional[Path]]:
    """Temporarily download audio (or mp4 stream) using yt-dlp."""
    ensure_data_dirs()
    token = uuid.uuid4().hex[:8]
    out_template = str(TEMP_AUDIO_DIR / f"{reel_id}_{token}.%(ext)s")
    cookie_path = TEMP_AUDIO_DIR / f"cookies_{token}.txt"
    has_cookies = export_netscape_cookies(cookie_path)
    if not has_cookies:
        cookie_path = None

    def attempt_download(use_cookies: bool) -> Path:
        ydl_opts = {
            "format": "bestaudio[ext=m4a]/bestaudio/best[ext=mp4]/best",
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
            filename = Path(ydl.prepare_filename(info))
            if filename.exists():
                return filename

        matches = list(TEMP_AUDIO_DIR.glob(f"{reel_id}_{token}.*"))
        if matches:
            return matches[0]
        raise FileNotFoundError("yt-dlp did not produce an audio/media file.")

    try:
        try:
            audio_path = attempt_download(use_cookies=bool(cookie_path))
        except Exception as first_err:
            if cookie_path:
                logger.warning("yt-dlp with cookies failed (%s), retrying without cookies...", first_err)
                audio_path = attempt_download(use_cookies=False)
            else:
                raise
        return audio_path, cookie_path
    except Exception:
        if cookie_path and cookie_path.exists():
            cookie_path.unlink(missing_ok=True)
        for leftover in TEMP_AUDIO_DIR.glob(f"{reel_id}_{token}.*"):
            leftover.unlink(missing_ok=True)
        raise


def _extract_viral_hook(segments: List[dict], full_transcript: str) -> str:
    """Highlight the first 3 seconds / opening sentence as the Viral Hook."""
    if not full_transcript.strip() or full_transcript.startswith("[No speech"):
        return "No spoken hook detected (music or visual-only Reel)."

    first_3s_parts = [
        s["text"].strip()
        for s in segments
        if s["start"] < 3.2 and s["text"].strip()
    ]
    first_3s_text = " ".join(first_3s_parts).strip()

    sentence_match = re.match(r"^(.+?[.!?।])(?:\s|$)", full_transcript.strip())
    first_sentence = sentence_match.group(1).strip() if sentence_match else ""

    if first_3s_text and first_sentence:
        if len(first_sentence) <= 220 and len(first_sentence) >= len(first_3s_text):
            return first_sentence
        return first_3s_text

    if first_sentence and len(first_sentence) <= 240:
        return first_sentence
    if first_3s_text:
        return first_3s_text

    words = full_transcript.strip().split()
    return " ".join(words[:18]) + ("..." if len(words) > 18 else "")


def extract_and_save_script_sync(
    reel_url: str,
    reel_id: str,
    model_name: str,
    script_language: str = "english",
) -> dict:
    """
    Download audio temporarily with yt-dlp, decode via PyAV, transcribe locally with
    faster-whisper strictly into English, Hindi (Devanagari), or Hinglish (Roman),
    never Urdu/Arabic script, extract the opening Viral Hook, and clean up temp files.
    """
    lang_mode = script_language.lower().strip()
    if lang_mode not in VALID_SCRIPT_LANGUAGES:
        lang_mode = "english"

    audio_path: Optional[Path] = None
    cookie_path: Optional[Path] = None
    try:
        audio_path, cookie_path = _download_temp_audio(reel_url, reel_id)
        audio_array = _decode_audio_to_float32(audio_path)

        # Hindi/Hinglish script generation requires `small` model for clean Devanagari
        effective_model_name = "small" if lang_mode in ("hindi", "hinglish") else model_name
        model = _get_whisper_model(effective_model_name)

        def run_transcribe(use_vad: bool):
            if lang_mode == "english":
                # Translates Hindi/Hinglish speech into clean English, keeps English as English
                segs, inf = model.transcribe(
                    audio_array,
                    task="translate",
                    beam_size=2,
                    vad_filter=use_vad,
                    condition_on_previous_text=False,
                )
            else:
                # Hindi / Hinglish: lock Devanagari script via initial_prompt & language='hi'
                segs, inf = model.transcribe(
                    audio_array,
                    language="hi",
                    initial_prompt=_DEVA_INITIAL_PROMPT,
                    beam_size=2,
                    vad_filter=use_vad,
                    condition_on_previous_text=False,
                )
            return list(segs), inf

        try:
            seg_list, info = run_transcribe(use_vad=True)
        except Exception as vad_err:
            logger.warning("VAD fallback (%s), retrying without vad_filter...", vad_err)
            seg_list, info = run_transcribe(use_vad=False)

        if not seg_list:
            seg_list, info = run_transcribe(use_vad=False)

        # Safety net: if Urdu/Arabic script ever leaked into Hindi/Hinglish output, fall back to English translate
        joined_raw = " ".join((s.text or "").strip() for s in seg_list)
        output_lang_label = lang_mode.upper()
        if _contains_arabic_urdu(joined_raw):
            logger.warning("Detected non-Devanagari/Urdu script; falling back to English translation.")
            segs_en, info = model.transcribe(
                audio_array,
                task="translate",
                beam_size=2,
                vad_filter=True,
                condition_on_previous_text=False,
            )
            seg_list = list(segs_en)
            output_lang_label = "ENGLISH"

        segments: List[dict] = []
        transcript_parts: List[str] = []
        for seg in seg_list:
            text = (seg.text or "").strip()
            if not text:
                continue
            if lang_mode == "hinglish" and output_lang_label != "ENGLISH":
                text = _devanagari_to_hinglish(text)
            segments.append(
                {
                    "start": round(float(seg.start), 2),
                    "end": round(float(seg.end), 2),
                    "text": text,
                }
            )
            transcript_parts.append(text)

        full_transcript = " ".join(transcript_parts).strip()
        if not full_transcript:
            full_transcript = "[No speech detected in audio track]"

        hook_text = _extract_viral_hook(segments, full_transcript)

        return {
            "hook_text": hook_text,
            "full_transcript": full_transcript,
            "segments": segments,
            "language": output_lang_label,
            "model_used": effective_model_name,
            "duration_seconds": round(float(getattr(info, "duration", 0.0) or 0.0), 2),
        }
    finally:
        if audio_path and audio_path.exists():
            try:
                audio_path.unlink()
                logger.info("Deleted temporary audio file: %s", audio_path)
            except Exception as exc:
                logger.warning("Could not delete temp audio %s: %s", audio_path, exc)
        if cookie_path and cookie_path.exists():
            try:
                cookie_path.unlink()
            except Exception:
                pass


def persist_saved_script(db: Session, reel: Reel, result: dict) -> SavedScript:
    existing = db.query(SavedScript).filter(SavedScript.reel_db_id == reel.id).first()
    segments_json = json.dumps(result["segments"], ensure_ascii=False)

    if existing:
        existing.hook_text = result["hook_text"]
        existing.full_transcript = result["full_transcript"]
        existing.segments_json = segments_json
        existing.language = result.get("language")
        existing.model_used = result["model_used"]
        existing.duration_seconds = result.get("duration_seconds")
        script = existing
    else:
        script = SavedScript(
            reel_db_id=reel.id,
            hook_text=result["hook_text"],
            full_transcript=result["full_transcript"],
            segments_json=segments_json,
            language=result.get("language"),
            model_used=result["model_used"],
            duration_seconds=result.get("duration_seconds"),
        )
        db.add(script)

    db.commit()
    db.refresh(script)
    return script
