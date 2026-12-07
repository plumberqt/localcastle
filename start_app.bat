@echo off
setlocal enabledelayedexpansion
title Sandcastle Local Launcher

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"
set "VENV_PYTHON=%BACKEND_DIR%\.venv\Scripts\python.exe"

if not exist "%VENV_PYTHON%" (
    set "VENV_PYTHON=python"
)

for /f "delims=" %%i in ('"%VENV_PYTHON%" -c "import sys; sys.path.insert(0, r'%BACKEND_DIR%'); from app.config import get_local_ip; print(get_local_ip())"') do set "LOCAL_IP=%%i"
if "%LOCAL_IP%"=="" set "LOCAL_IP=127.0.0.1"

echo ============================================================
echo   SANDCASTLE LOCAL - Instagram Viral Reel Intelligence
echo ============================================================
echo   Local PC Dashboard  : http://localhost:3000
echo   Wi-Fi / Phone URL   : http://%LOCAL_IP%:3000
echo   Backend API (LAN)   : http://%LOCAL_IP%:8000
echo   SQLite Data Folder  : %ROOT_DIR%data
echo ============================================================
echo.

echo [1/2] Starting FastAPI Backend on 0.0.0.0:8000...
start "Sandcastle Local - Backend (8000)" cmd /k "cd /d "%BACKEND_DIR%" && "%VENV_PYTHON%" -m uvicorn app.main:app --host 0.0.0.0 --port 8000"

timeout /t 2 /nobreak >nul

echo [2/2] Starting Next.js Frontend on 0.0.0.0:3000...
if exist "%FRONTEND_DIR%\.next\BUILD_ID" (
    start "Sandcastle Local - Frontend (3000)" cmd /k "cd /d "%FRONTEND_DIR%" && npm run start"
) else (
    start "Sandcastle Local - Frontend (3000)" cmd /k "cd /d "%FRONTEND_DIR%" && npm run dev"
)

echo.
echo Both servers are launching in separate terminal windows.
echo Open http://localhost:3000 on this PC or http://%LOCAL_IP%:3000 on your Wi-Fi devices.
pause
