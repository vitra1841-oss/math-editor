@echo off
setlocal
title Math Editor Launcher
color 0A

echo ===================================================
echo             MATH EDITOR WITH AI ASSISTANT
echo ===================================================
echo.

:: CẤU HÌNH TÊN FILE ICON CỦA BẠN TẠI ĐÂY (Thay đổi nếu file của bạn tên khác)
set "ICON_NAME=icon.ico"

:: 1. Check for node_modules
if not exist "node_modules" (
    echo [INFO] Installing dependencies... This may take a minute.
    call npm install
    if %errorlevel% neq 0 (
        color 0C
        echo [ERROR] npm install failed. Please check your internet connection and Node.js installation.
        pause
        exit /b
    )
    echo [SUCCESS] Dependencies installed.
    echo.
)

:: 2. Create Desktop Shortcut ONLY if it doesn't exist (Sử dụng file .ico trong thư mục root)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$dp=[System.Environment]::GetFolderPath('Desktop');$sp=[System.IO.Path]::Combine($dp,'Math Editor.lnk');if(-not (Test-Path $sp)){Write-Host '[INFO] Creating desktop shortcut...';$s=(New-Object -ComObject WScript.Shell).CreateShortcut($sp);$s.TargetPath='%~f0';$s.WorkingDirectory='%~dp0';if(Test-Path '%~dp0%ICON_NAME%'){$s.IconLocation='%~dp0%ICON_NAME%'}else{$s.IconLocation='shell32.dll,14'};$s.Description='Launch Math Editor with AI Assistant';$s.Save()}"

:: 3. Launch browser opener in background
start /b cmd /c "timeout /t 1 /nobreak >nul && start "" "http://localhost:5173""

:: 4. Start the dev server
echo [INFO] Launching server...
echo [INFO] Server will open in your browser automatically once ready.
echo.
call npm run dev
