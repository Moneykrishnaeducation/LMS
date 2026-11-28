@echo off
setlocal
set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%lms_backend"

if /I "%~1"=="--inline" (
    cd /d "%BACKEND_DIR%"
    python mail_server.py %2 %3 %4 %5 %6
    exit /b %ERRORLEVEL%
)

start "LMS Mail Server (SMTP :1025 | Web :8025)" cmd /k "cd /d "%BACKEND_DIR%" && python mail_server.py %*"
echo Started LMS Mail Server in a separate terminal window.
echo   SMTP Server : 127.0.0.1:1025
echo   Web Inbox   : http://127.0.0.1:8025
