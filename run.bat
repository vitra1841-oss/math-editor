@echo off
title Math Editor Launcher
color 0A

echo ===================================================
echo             MATH EDITOR WITH GEMINI AI
echo ===================================================
echo.

REM Check for .env
if not exist ".env" (
    echo [INFO] Creating .env from .env.example...
    copy ".env.example" ".env"
    echo [SUCCESS] .env created! Please open .env and add your API Key.
    echo.
)

REM Check for node_modules
if not exist "node_modules" (
    echo [INFO] Installing dependencies...
    call npm install
    if errorlevel 1 (
        color 0C
        echo [ERROR] npm install failed.
        pause
        exit /b
    )
    echo [SUCCESS] Dependencies installed.
    echo.
)

echo [INFO] Launching development server...
echo.

cmd /k npm run dev