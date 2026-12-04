$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$pidFile = Join-Path $root ".local-pids.json"
$backendEnv = Join-Path $root "backend\.env"

Write-Host "=== Starting Attendance (MySQL-Only Local Mode) ===" -ForegroundColor Cyan

# 1. Check required software
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js is not installed." }
if (-not (Get-Command py -ErrorAction SilentlyContinue)) { throw "Python 3.11 (py launcher) is not installed." }

# 2. Check MySQL80 service & port 3306
$mysqlSvc = Get-Service -Name "MySQL80" -ErrorAction SilentlyContinue
if ($mysqlSvc -and $mysqlSvc.Status -ne "Running") {
    Write-Host "Starting MySQL80 Windows service..." -ForegroundColor Yellow
    Start-Service -Name "MySQL80" -ErrorAction SilentlyContinue
}
$mysqlPort = Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue
if (-not $mysqlPort) {
    throw "MySQL is not listening on port 3306. Please ensure MySQL80 is running."
}

# Read configured backend port (defaults to 5001)
$backendPort = 5001
if (Test-Path $backendEnv) {
    Get-Content $backendEnv | ForEach-Object {
        if ($_ -match '^PORT=(\d+)') { $backendPort = [int]$matches[1] }
    }
}

$managedPids = @{}

# 3. Start Python FastAPI Face API on 127.0.0.1:8000 (auto-creates face_embeddings table on startup)
$faceListening = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
if (-not $faceListening) {
    Write-Host "Starting Python FastAPI Face Recognition API (127.0.0.1:8000)..." -ForegroundColor Cyan
    $faceProc = Start-Process powershell -PassThru -ArgumentList "-NoExit", "-Command", "cd '$root\face-backend'; .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000"
    $managedPids["faceApiPid"] = $faceProc.Id

    $healthy = $false
    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Seconds 1
        try {
            $resp = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/faces/health" -TimeoutSec 2
            if ($resp.status -eq "ok") {
                $healthy = $true
                break
            }
        } catch {}
    }
    if (-not $healthy) {
        Write-Host "WARNING: Face API did not respond healthy within 20s. Check the Face API terminal." -ForegroundColor Yellow
    } else {
        Write-Host "Face API is online (MySQL attendance_db connected)!" -ForegroundColor Green
    }
} else {
    Write-Host "Face API port 8000 is already listening." -ForegroundColor Green
}

# 4. Start Node.js Backend
$backendListening = Get-NetTCPConnection -LocalPort $backendPort -State Listen -ErrorAction SilentlyContinue
if (-not $backendListening) {
    Write-Host "Starting Node.js Backend (http://localhost:$backendPort)..." -ForegroundColor Cyan
    $beProc = Start-Process powershell -PassThru -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npm run dev"
    $managedPids["backendPid"] = $beProc.Id
} else {
    Write-Host "Backend port $backendPort is already listening." -ForegroundColor Green
}

# 5. Start React Frontend
$feListening = Get-NetTCPConnection -LocalPort 5175 -State Listen -ErrorAction SilentlyContinue
if (-not $feListening) {
    Write-Host "Starting React Frontend (http://localhost:5175)..." -ForegroundColor Cyan
    $feProc = Start-Process powershell -PassThru -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"
    $managedPids["frontendPid"] = $feProc.Id
} else {
    Write-Host "Frontend port 5175 is already listening." -ForegroundColor Green
}

if ($managedPids.Count -gt 0) {
    $managedPids | ConvertTo-Json | Set-Content -Path $pidFile
}

Start-Sleep -Seconds 2
Start-Process "http://localhost:5175"
Write-Host "Attendance is ready at http://localhost:5175" -ForegroundColor Green
