@echo off
title Math Editor Launcher
color 0A

echo ===================================================
echo             MATH EDITOR WITH GEMINI AI
echo ===================================================
echo.

:: 1. Check for .env file
if not exist .env (
    echo [INFO] Creating .env from .env.example...
    copy .env.example .env > nul
    echo [SUCCESS] .env created! Please open .env and add your Gemini API Key.
    echo.
)

:: 2. Check for node_modules
if not exist node_modules (
    echo [INFO] Installing required dependencies (first time setup)...
    call npm install
    if %errorlevel% neq 0 (
        color 0C
        echo [ERROR] npm install failed. Please ensure Node.js is installed.
        pause
        exit /b %errorlevel%
    )
    echo [SUCCESS] Dependencies installed successfully!
    echo.
)

:: 3. Start the dev server
echo [INFO] Launching development server...
echo.
call npm run dev

if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Failed to start development server.
    pause
)
