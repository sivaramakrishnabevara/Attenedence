$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

Write-Host "=== Attendance Local Setup (External Face API Mode) ===" -ForegroundColor Cyan

Write-Host "[1/2] Installing Node.js backend dependencies & running MySQL migration..." -ForegroundColor Yellow
Push-Location "$root\backend"
npm install
npm run migrate
npm run build
Pop-Location

Write-Host "[2/2] Installing React frontend dependencies..." -ForegroundColor Yellow
Push-Location "$root\frontend"
npm install
Pop-Location

Write-Host "Setup complete! Configure FACE_API_BASE_URL in backend/.env and run .\start-local.bat." -ForegroundColor Green
