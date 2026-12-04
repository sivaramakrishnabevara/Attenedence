$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendEnv = Join-Path $root "backend\.env"

if (-not (Test-Path $backendEnv)) {
    Write-Host "ERROR: backend\.env not found." -ForegroundColor Red
    Write-Host "Run: Copy-Item backend\.env.example backend\.env and set DB_PASSWORD, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD." -ForegroundColor Yellow
    exit 1
}

$backendPort = 5000
$faceApiUrl = "http://127.0.0.1:8081/api/faces"
$faceApiCmd = ""

Get-Content $backendEnv | ForEach-Object {
    if ($_ -match '^PORT=(\d+)') {
        $backendPort = [int]$matches[1]
    } elseif ($_ -match '^FACE_API_BASE_URL=(.+)$') {
        $faceApiUrl = $matches[1].Trim()
    } elseif ($_ -match '^FACE_API_START_CMD=(.+)$') {
        $faceApiCmd = $matches[1].Trim()
    }
}

# 1. Start External Face API / SSH Tunnel if configured and not already listening
try {
    $uri = [System.Uri]$faceApiUrl
    $faceHost = $uri.Host
    $facePort = if ($uri.Port -gt 0) { $uri.Port } else { 8081 }
} catch {
    $faceHost = "127.0.0.1"
    $facePort = 8081
}

if ($faceHost -eq "127.0.0.1" -or $faceHost -eq "localhost") {
    $faceListening = Get-NetTCPConnection -LocalPort $facePort -State Listen -ErrorAction SilentlyContinue
    if (-not $faceListening) {
        if ($faceApiCmd) {
            Write-Host "Starting Face API / SSH Tunnel on port $facePort..." -ForegroundColor Cyan
            Start-Process powershell -ArgumentList "-NoExit", "-Command", $faceApiCmd
            Start-Sleep -Seconds 2
        } else {
            Write-Host "NOTE: Face API is not listening on port $facePort and FACE_API_START_CMD is not set in backend/.env." -ForegroundColor Yellow
            Write-Host "      Add FACE_API_START_CMD=ssh -N -L 8081:127.0.0.1:8081 user@server in backend/.env to auto-start it." -ForegroundColor Yellow
        }
    } else {
        Write-Host "Face API / Tunnel already listening on port $facePort." -ForegroundColor Green
    }
}

# 2. Check Backend Port
$portInUse = Get-NetTCPConnection -LocalPort $backendPort -State Listen -ErrorAction SilentlyContinue
if ($portInUse) {
    $pidInUse = $portInUse[0].OwningProcess
    Write-Host "WARNING: Port $backendPort is already in use by PID $pidInUse. Stop it first (Stop-Process -Id $pidInUse -Force) or change PORT in backend/.env." -ForegroundColor Yellow
    exit 1
}

# 3. Start Backend & Frontend
Write-Host "Starting Attendance Backend (http://localhost:$backendPort)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npm run dev"

Write-Host "Starting Attendance Frontend (http://localhost:5173)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"
