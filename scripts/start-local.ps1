<#
.SYNOPSIS
    Khoi dong toan bo he thong AI Class Room tai moi truong Local (InsForge BaaS + FastAPI Backend + Next.js Frontend).
.DESCRIPTION
    Script kiem tra Docker, khoi dong InsForge local neu chua chay, va huong dan hoac mo 2 cua so dev cho Backend & Frontend.
#>

$ErrorActionPreference = "Stop"

Write-Host "======================================================" -ForegroundColor Cyan
Write-Host "   AI CLASS ROOM - KHOI DONG MOI TRUONG LOCAL DEV     " -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Cyan

# 1. Kiem tra va bo sung Git sh vao PATH neu chua co (cho InsForge CLI tren Windows)
if (-not (Get-Command "sh" -ErrorAction SilentlyContinue)) {
    $gitPaths = @("C:\Program Files\Git\bin", "C:\Program Files\Git\usr\bin")
    foreach ($p in $gitPaths) {
        if (Test-Path $p) {
            $env:PATH = "$p;$env:PATH"
        }
    }
}

# 2. Kiem tra Docker Desktop
Write-Host "`n[1/3] Kiem tra Docker daemon..." -ForegroundColor Yellow
try {
    $dockerVersion = docker info --format '{{.ServerVersion}}' 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $dockerVersion) {
        throw "Docker chua chay hoac khong the ket noi!"
    }
    Write-Host " -> Docker da san sang (version: $dockerVersion)." -ForegroundColor Green
} catch {
    Write-Host " [!] Docker Desktop chua bat. Vui long bat Docker Desktop truoc khi chay local InsForge!" -ForegroundColor Red
    exit 1
}

# 3. Kiem tra & khoi dong InsForge Local
Write-Host "`n[2/3] Kiem tra InsForge BaaS Local (port 7140)..." -ForegroundColor Yellow
$insforgeStatus = npx @insforge/cli local status 2>$null
if ($insforgeStatus -match "not responding|No containers") {
    Write-Host " -> Dang khoi dong InsForge BaaS qua Docker..." -ForegroundColor Yellow
    npx @insforge/cli local start
    if ($LASTEXITCODE -ne 0) {
        Write-Host " [!] Khong the khoi dong InsForge Local." -ForegroundColor Red
        exit 1
    }
}
Write-Host " -> InsForge BaaS Local dang hoat dong tai http://localhost:7140" -ForegroundColor Green

# 4. Huong dan khoi dong Backend va Frontend
Write-Host "`n[3/3] San sang khoi dong Backend & Frontend!" -ForegroundColor Green
Write-Host "------------------------------------------------------" -ForegroundColor Gray
Write-Host "Ban co the mo 2 terminal rieng hoac de script mo cua so moi:" -ForegroundColor White
Write-Host "  * Backend:   cd backend && .\venv\Scripts\activate && uvicorn app.main:app --reload --port 8000" -ForegroundColor Cyan
Write-Host "  * Frontend:  cd frontend && npm run dev (http://localhost:3000)" -ForegroundColor Cyan
Write-Host "------------------------------------------------------" -ForegroundColor Gray

$choice = Read-Host "Ban co muon tu dong mo 2 cua so rieng cho Backend va Frontend ngay bay gio khong? (Y/n)"
if ($choice -ne 'n' -and $choice -ne 'N') {
    # Mo Backend trong cua so PowerShell moi
    Start-Process pwsh -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\..\backend'; .\venv\Scripts\activate; Write-Host '--- KHOI DONG FASTAPI BACKEND (PORT 8000) ---' -ForegroundColor Cyan; uvicorn app.main:app --reload --port 8000"
    
    # Mo Frontend trong cua so PowerShell moi
    Start-Process pwsh -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\..\frontend'; Write-Host '--- KHOI DONG NEXT.JS FRONTEND (PORT 3000) ---' -ForegroundColor Cyan; npm run dev"
    
    Write-Host "`n Da mo 2 cua so terminal cho Backend va Frontend. He thong dang san sang tai:" -ForegroundColor Green
    Write-Host "  - Frontend: http://localhost:3000" -ForegroundColor Yellow
    Write-Host "  - Backend API: http://localhost:8000/docs" -ForegroundColor Yellow
    Write-Host "  - InsForge Dashboard: http://localhost:7140" -ForegroundColor Yellow
}
