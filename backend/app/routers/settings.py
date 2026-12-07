import asyncio
from fastapi import APIRouter

from app.config import BACKEND_PORT, FRONTEND_PORT, get_local_ip
from app.schemas import (
    AppSettingsOut,
    AppSettingsUpdate,
    CredentialsLoginRequest,
    CredentialsLoginResponse,
    SessionIdSaveRequest,
    SessionIdSaveResponse,
    SessionStatusOut,
)
from app.services.ig_session import session_manager
from app.services.transcriber import (
    get_posts_per_creator,
    get_script_language,
    get_whisper_model_name,
    set_posts_per_creator,
    set_script_language,
    set_whisper_model_name,
)

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("", response_model=AppSettingsOut)
def get_settings():
    local_ip = get_local_ip()
    return AppSettingsOut(
        whisper_model=get_whisper_model_name(),
        script_language=get_script_language(),
        posts_per_creator=get_posts_per_creator(),
        local_ip=local_ip,
        frontend_network_url=f"http://{local_ip}:{FRONTEND_PORT}",
        backend_network_url=f"http://{local_ip}:{BACKEND_PORT}",
        session=SessionStatusOut(**session_manager.get_status()),
    )


@router.patch("", response_model=AppSettingsOut)
def update_settings(payload: AppSettingsUpdate):
    if payload.whisper_model is not None:
        set_whisper_model_name(payload.whisper_model)
    if payload.script_language is not None:
        set_script_language(payload.script_language)
    if payload.posts_per_creator is not None:
        set_posts_per_creator(payload.posts_per_creator)
    return get_settings()


@router.get("/session/status", response_model=SessionStatusOut)
def get_session_status():
    return SessionStatusOut(**session_manager.get_status())


@router.post("/session/login")
def launch_burner_login():
    return session_manager.start_login_browser()


@router.post("/session/credentials", response_model=CredentialsLoginResponse)
async def login_burner_with_credentials(payload: CredentialsLoginRequest):
    result = await asyncio.to_thread(
        session_manager.login_with_credentials,
        payload.username,
        payload.password,
    )
    return CredentialsLoginResponse(
        success=result["success"],
        message=result["message"],
        session=SessionStatusOut(**session_manager.get_status()),
    )


@router.post("/session/cookie", response_model=SessionIdSaveResponse)
async def save_burner_session_id(payload: SessionIdSaveRequest):
    result = await asyncio.to_thread(
        session_manager.save_session_id,
        payload.sessionid,
        payload.verify,
    )
    return SessionIdSaveResponse(
        success=result["success"],
        verified=result["verified"],
        message=result["message"],
        session=SessionStatusOut(**session_manager.get_status()),
    )


@router.post("/session/cancel")
def cancel_burner_login():
    session_manager.cancel_login()
    return {"cancelled": True}


@router.delete("/session")
def clear_burner_session():
    session_manager.clear_session()
    return {"cleared": True}
