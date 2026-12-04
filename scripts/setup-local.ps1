$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

Write-Host "=== Attendance Local Setup (MySQL-Only) ===" -ForegroundColor Cyan

# 1. Backend dependencies, build, and MySQL migration
Write-Host "[1/3] Installing Node.js backend dependencies & running MySQL migration..." -ForegroundColor Yellow
Push-Location "$root\backend"
npm install
npm run migrate
npm run build
Pop-Location

# 2. Frontend dependencies
Write-Host "[2/3] Installing React frontend dependencies..." -ForegroundColor Yellow
Push-Location "$root\frontend"
npm install
Pop-Location

# 3. Python face-backend venv, MySQL driver, & ONNX models
Write-Host "[3/3] Setting up Python 3.11 face-backend & downloading local ONNX models..." -ForegroundColor Yellow
Push-Location "$root\face-backend"
if (-not (Test-Path ".venv")) {
    py -3.11 -m venv .venv
}
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe download_models.py
Pop-Location

Write-Host "Local setup complete! Run .\start-local.bat to start all services." -ForegroundColor Green
