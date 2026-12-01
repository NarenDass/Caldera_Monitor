# Cyber Attack Emulation & Centralized Log Monitoring Platform
# Startup script for Windows PowerShell

Write-Host "======================================================" -ForegroundColor Cyan
Write-Host "   Starting Cyber Attack & Log Monitoring Platform    " -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Cyan

# 1. Verify / Start MongoDB container
$mongoRunning = docker ps --filter "name=mongodb" --format "{{.Names}}"
if (-not $mongoRunning) {
    Write-Host "[*] Starting MongoDB container..." -ForegroundColor Yellow
    docker start mongodb 2>$null
    if ($LASTEXITCODE -ne 0) {
        docker run -d --name mongodb -p 27017:27017 mongo:7
    }
} else {
    Write-Host "[+] MongoDB container is active (port 27017)" -ForegroundColor Green
}

# 2. Verify Victim Containers
Write-Host "[*] Verifying victim target containers (web, app, db, iot)..." -ForegroundColor Yellow
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

# 3. Launch Backend in new window
Write-Host "[*] Launching Backend on http://localhost:3001..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; Write-Host '--- BACKEND SERVER (Port 3001) ---' -ForegroundColor Green; npm run dev"

# 4. Launch Frontend in new window
Write-Host "[*] Launching Frontend on http://localhost:5173..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; Write-Host '--- FRONTEND VITE (Port 5173) ---' -ForegroundColor Green; npm run dev"

Write-Host "======================================================" -ForegroundColor Green
Write-Host "  Platform services initiated!                        " -ForegroundColor Green
Write-Host "  Frontend: http://localhost:5173                     " -ForegroundColor White
Write-Host "  Backend:  http://localhost:3001                     " -ForegroundColor White
Write-Host "======================================================" -ForegroundColor Green
