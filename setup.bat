@echo off
setlocal
title Sandcastle Local - First Time Setup

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"

echo ============================================================
echo   SANDCASTLE LOCAL - Portable Setup (Windows)
echo ============================================================

echo [1/4] Setting up Python virtual environment...
if not exist "%BACKEND_DIR%\.venv\Scripts\python.exe" (
    python -m venv "%BACKEND_DIR%\.venv"
)

echo [2/4] Installing backend Python packages...
"%BACKEND_DIR%\.venv\Scripts\python.exe" -m pip install -r "%BACKEND_DIR%\requirements.txt"

echo [3/4] Installing Playwright Chromium browser...
"%BACKEND_DIR%\.venv\Scripts\python.exe" -m playwright install chromium

echo [4/4] Installing and building Next.js frontend...
cd /d "%FRONTEND_DIR%"
call npm install
call npm run build

echo.
echo Setup complete! Double-click start_app.bat to launch Sandcastle Local.
pause
