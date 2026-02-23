# AI-Powered Personal Knowledge OS — Quick Start (Windows)
# Run this script from the project root

Write-Host "`n🧠 AI-Powered Personal Knowledge OS" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan

# 1. Check for .env
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "`n⚠️  Created .env from .env.example" -ForegroundColor Yellow
    Write-Host "   Please open .env and set your OPENAI_API_KEY" -ForegroundColor Yellow
}

# 2. Install frontend dependencies if needed
if (-not (Test-Path "frontend\node_modules")) {
    Write-Host "`n📦 Installing frontend dependencies..." -ForegroundColor Green
    Set-Location frontend
    npm install
    Set-Location ..
}

# 3. Install backend dependencies if needed
if (-not (Test-Path "backend\venv")) {
    Write-Host "`n🐍 Creating Python virtual environment..." -ForegroundColor Green
    python -m venv backend\venv
    & "backend\venv\Scripts\pip.exe" install -r backend\requirements.txt
}

Write-Host "`n🚀 Starting services..." -ForegroundColor Green
Write-Host "   Frontend → http://localhost:5173" -ForegroundColor White
Write-Host "   Backend API → http://localhost:8000" -ForegroundColor White
Write-Host "   API Docs → http://localhost:8000/docs" -ForegroundColor White
Write-Host "`n   Press Ctrl+C to stop all services`n" -ForegroundColor Gray

# Start backend in background
$backend = Start-Process powershell -ArgumentList "-NoExit", "-Command", `
    "cd '$PWD\backend'; .\venv\Scripts\Activate.ps1; uvicorn app.main:app --reload --port 8000" `
    -PassThru

# Start frontend in background
$frontend = Start-Process powershell -ArgumentList "-NoExit", "-Command", `
    "cd '$PWD\frontend'; npm run dev" `
    -PassThru

# Open browser after 3 seconds
Start-Sleep 3
Start-Process "http://localhost:5173"

Write-Host "✅ Both services started! Browser opening..." -ForegroundColor Green
Write-Host "   Backend PID: $($backend.Id)" -ForegroundColor Gray
Write-Host "   Frontend PID: $($frontend.Id)" -ForegroundColor Gray

# Wait
Wait-Process -Id $frontend.Id
