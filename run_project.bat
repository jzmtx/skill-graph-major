@echo off
title SkillGraph - 1-Click Launcher
color 0B

echo =====================================================================
echo                 STARTING SKILLGRAPH AI PLATFORM
echo =====================================================================
echo.

:: Verify environment files
if not exist "%~dp0backend\.env" (
    color 0C
    echo [ERROR] Missing backend\.env file!
    echo Please make sure backend\.env exists before starting.
    pause
    exit /b 1
)

if not exist "%~dp0frontend\.env.local" (
    color 0C
    echo [ERROR] Missing frontend\.env.local file!
    echo Please make sure frontend\.env.local exists before starting.
    pause
    exit /b 1
)

echo [1/3] Starting FastAPI Backend on port 8000...
start "SkillGraph Backend (FastAPI :8000)" cmd /k "title SkillGraph Backend && cd /d "%~dp0backend" && if exist venv\Scripts\activate.bat (call venv\Scripts\activate.bat) && uvicorn main:app --port 8000 --reload"

echo [2/3] Starting Next.js Frontend on port 3000...
start "SkillGraph Frontend (Next.js :3000)" cmd /k "title SkillGraph Frontend && cd /d "%~dp0frontend" && npm run dev"

echo [3/3] Waiting for servers to initialize...
timeout /t 5 /nobreak >nul

echo.
echo =====================================================================
echo   SkillGraph is now running!
echo   Opening browser at: http://localhost:3000
echo =====================================================================
echo.
echo ---------------------------------------------------------------------
echo                     DEMO LOGIN CREDENTIALS CHEATSHEET
echo    (All passwords follow the standard rule: Acntname@123)
echo ---------------------------------------------------------------------
echo   ROLE        NAME                    EMAIL                            PASSWORD
echo   ----        ----                    -----                            --------
echo   STUDENT     Aarav Sharma (Star)     Aarav@skillgraph.com             Aarav@123
echo   STUDENT     Priya Rao (AI / ML)     Priya@skillgraph.com             Priya@123
echo   STUDENT     Nikhil Verma (Novice)   Nikhil@skillgraph.com            Nikhil@123
echo   TPO         Prof. Amar (Canara)     Tpo.canara@skillgraph.com        Tpo.canara@123
echo   ALUMNI      Thejas Rao (Microsoft)  Alumni.thejas@skillgraph.com     Alumni.thejas@123
echo   RECRUITER   Pooja Varma (Google)    Recruiter.google@skillgraph.com  Recruiter.google@123
echo ---------------------------------------------------------------------
echo   * On the login page, you can also 1-CLICK any demo account button!
echo   * To STOP the project anytime, double-click "stop_project.bat"
echo =====================================================================
echo.

start http://localhost:3000
echo Press any key to close this launcher window (servers stay running in their own windows)...
pause >nul
exit

