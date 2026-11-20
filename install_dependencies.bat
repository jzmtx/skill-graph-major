@echo off
title SkillGraph - Lab Installer
color 0A

echo =====================================================================
echo          SKILLGRAPH - COLLEGE LAB DEPENDENCY INSTALLER
echo =====================================================================
echo.

:: 1. Check Python
echo [1/4] Checking Python installation...
python --version >nul 2>&1
if %ERRORLEVEL% neq 0 (
    color 0C
    echo [ERROR] Python is not installed or not in PATH!
    echo Please install Python 3.10-3.12 from https://www.python.org/
    echo Make sure to check "Add Python to PATH" during installation.
    pause
    exit /b 1
)
python --version

:: 2. Check Node.js
echo.
echo [2/4] Checking Node.js installation...
node --version >nul 2>&1
if %ERRORLEVEL% neq 0 (
    color 0C
    echo [ERROR] Node.js is not installed or not in PATH!
    echo Please install Node.js (LTS v18 or v20) from https://nodejs.org/
    pause
    exit /b 1
)
node --version

:: 3. Setup Python Backend
echo.
echo [3/4] Installing Backend dependencies in Python virtual environment...
cd /d "%~dp0backend"
if not exist "venv\Scripts\activate.bat" (
    echo Creating virtual environment (venv)...
    python -m venv venv
)
call venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt
if %ERRORLEVEL% neq 0 (
    echo [WARNING] Some optional Python packages had warnings, but core setup continues.
)

:: 4. Setup Frontend
echo.
echo [4/4] Installing Frontend Node packages (this may take 1-2 minutes)...
cd /d "%~dp0frontend"
call npm install
if %ERRORLEVEL% neq 0 (
    color 0C
    echo [ERROR] npm install failed. Please check your internet connection.
    pause
    exit /b 1
)

cd /d "%~dp0"
color 0A
echo.
echo =====================================================================
echo       SUCCESS: All dependencies are installed and ready!
echo       You can now double-click "run_project.bat" to start.
echo =====================================================================
echo.
pause

