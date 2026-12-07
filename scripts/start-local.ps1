$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$pidFile = Join-Path $root ".local-pids.json"
$backendEnv = Join-Path $root "backend\.env"

Write-Host "=== Starting Attendance (External Face API Mode) ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js is not installed." }

# Check MySQL80 service & port 3306
$mysqlSvc = Get-Service -Name "MySQL80" -ErrorAction SilentlyContinue
if ($mysqlSvc -and $mysqlSvc.Status -ne "Running") {
    Write-Host "Starting MySQL80 Windows service..." -ForegroundColor Yellow
    Start-Service -Name "MySQL80" -ErrorAction SilentlyContinue
}
$mysqlPort = Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue
if (-not $mysqlPort) {
    throw "MySQL is not listening on port 3306. Please ensure MySQL80 is running."
}

$backendPort = 5001
if (Test-Path $backendEnv) {
    Get-Content $backendEnv | ForEach-Object {
        if ($_ -match '^PORT=(\d+)') { $backendPort = [int]$matches[1] }
    }
}

$managedPids = @{}

# Start Node.js Backend
$backendListening = Get-NetTCPConnection -LocalPort $backendPort -State Listen -ErrorAction SilentlyContinue
if (-not $backendListening) {
    Write-Host "Starting Node.js Backend (http://localhost:$backendPort)..." -ForegroundColor Cyan
    $beProc = Start-Process powershell -PassThru -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npm run dev"
    $managedPids["backendPid"] = $beProc.Id
} else {
    Write-Host "Backend port $backendPort is already listening." -ForegroundColor Green
}

# Start React Frontend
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
