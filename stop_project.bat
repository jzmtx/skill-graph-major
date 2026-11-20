@echo off
title SkillGraph - Stop Servers
color 0E

echo =====================================================================
echo                STOPPING SKILLGRAPH LOCAL SERVERS
echo =====================================================================
echo.

echo Freeing port 8000 (Backend)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
    echo Killed Backend process PID: %%a
)

echo Freeing port 3000 (Frontend)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
    echo Killed Frontend process PID: %%a
)

echo.
echo =====================================================================
echo   SkillGraph servers have been stopped successfully!
echo =====================================================================
timeout /t 2 /nobreak >nul
exit

