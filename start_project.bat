@echo off
title ReliefSync Runner
echo ========================================================
echo          Starting ReliefSync Full-Stack System
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/3] Starting Backend API (FastAPI) on http://127.0.0.1:8000 ...
start "ReliefSync Backend" cmd /k "cd /d ""%~dp0backend"" && ""%~dp0.venv\Scripts\python.exe"" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

timeout /t 3 /nobreak >nul

echo [2/3] Starting Frontend (Next.js) on http://localhost:3000 ...
start "ReliefSync Frontend" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"

timeout /t 3 /nobreak >nul

echo [3/3] Opening ReliefSync in browser...
start http://localhost:3000

echo.
echo ========================================================
echo ReliefSync is running!
echo   Frontend : http://localhost:3000
echo   Backend  : http://127.0.0.1:8000
echo   Swagger  : http://127.0.0.1:8000/docs
echo ========================================================
pause
