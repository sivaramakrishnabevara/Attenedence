$ErrorActionPreference = "SilentlyContinue"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$pidFile = Join-Path $root ".local-pids.json"

Write-Host "=== Stopping Attendance Managed Processes ===" -ForegroundColor Cyan

if (Test-Path $pidFile) {
    $pids = Get-Content $pidFile | ConvertFrom-Json
    foreach ($prop in $pids.PSObject.Properties) {
        $procId = [int]$prop.Value
        if ($procId -gt 0) {
            Write-Host "Stopping $($prop.Name) (PID $procId)..."
            Stop-Process -Id $procId -Force
        }
    }
    Remove-Item $pidFile -Force
} else {
    Write-Host "No .local-pids.json found. Only stopping Attendance processes if started via start-local.ps1."
}

Write-Host "Note: MySQL80 and PostgreSQL data volumes are left intact." -ForegroundColor Gray
