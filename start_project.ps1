# ReliefSync Runner PowerShell Script
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "       Starting ReliefSync Full-Stack System" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

$root = $PSScriptRoot

Write-Host "`n[1/3] Starting Backend API (FastAPI) on http://127.0.0.1:8000 ..." -ForegroundColor Yellow
Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "cd /d `"$root\backend`" && `"$root\.venv\Scripts\python.exe`" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

Start-Sleep -Seconds 3

Write-Host "[2/3] Starting Frontend (Next.js) on http://localhost:3000 ..." -ForegroundColor Yellow
Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "cd /d `"$root\frontend`" && npm run dev"

Start-Sleep -Seconds 3

Write-Host "[3/3] Opening ReliefSync in default browser..." -ForegroundColor Green
Start-Process "http://localhost:3000"

Write-Host "`n========================================================" -ForegroundColor Cyan
Write-Host "ReliefSync is now running!" -ForegroundColor Green
Write-Host "  Frontend : http://localhost:3000" -ForegroundColor White
Write-Host "  Backend  : http://127.0.0.1:8000" -ForegroundColor White
Write-Host "  Swagger  : http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "========================================================`n" -ForegroundColor Cyan
