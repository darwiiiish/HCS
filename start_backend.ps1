# Starts the backend stack the mobile app talks to. Run with: .\start_backend.ps1
#
# What it starts (docker-compose.yml + docker-compose.override.yml):
#   gateway (Caddy) -> API on :3000, live video on :8888, admin site on :3001
#   api, media relay, admin website, db (Postgres on 127.0.0.1:5432), redis, backup
#
# Usage:
#   .\start_backend.ps1            # full stack for the app
#   .\start_backend.ps1 -Demo      # ...plus a fake camera (rtsp://demo-camera:8554/stall)
#   .\start_backend.ps1 -Down      # stop the stack (add -Demo to also stop the fake camera)
#
# First time only (before the first start):
#   Copy-Item .env.example .env                 # then set JWT_ACCESS_SECRET and MEDIA_SECRET
#   Copy-Item backend\.env.example backend\.env # then set SEED_ADMIN_* for the first admin
#   .\start_backend.ps1 -Demo
#   cd backend; npm install; npm run seed; cd ..  # creates the first admin (once)
#
# The app then uses it with:
#   .\emulator.ps1     # desktop preview, API at http://localhost:3000
#   .\physical.ps1     # USB phone, tunnels :3000 and :8888 with adb reverse

param(
    [switch]$Demo,
    [switch]$Down
)

Set-Location $PSScriptRoot
$ErrorActionPreference = "Stop"

function Test-Command($name) {
    $null -ne (Get-Command $name -ErrorAction SilentlyContinue)
}

if (-not (Test-Command "docker")) {
    Write-Host "Docker is not installed or not on PATH. Install Docker Desktop, then retry."
    exit 1
}

# "docker compose" (v2, with a space) is what this repo uses.
try {
    docker compose version | Out-Null
} catch {
    Write-Host "Docker Compose v2 not found. Update Docker Desktop, then retry."
    exit 1
}

$composeBase = @("compose")
if ($Demo) { $composeBase += @("--profile", "demo") }

if ($Down) {
    Write-Host "Stopping the backend stack..."
    # Include the demo profile so the fake camera stops too when it was started with -Demo.
    docker compose --profile demo down
    exit $LASTEXITCODE
}

# Root .env holds the compose secrets (JWT_ACCESS_SECRET, MEDIA_SECRET, ...).
if (-not (Test-Path -LiteralPath ".env")) {
    if (Test-Path -LiteralPath ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "Created .env from .env.example."
    } else {
        Write-Host "Missing .env and .env.example. Cannot start."
        exit 1
    }
}

# backend/.env is only needed for `npm run seed` / running the API with npm,
# but create it now so the first-run seed step just works.
if (-not (Test-Path -LiteralPath "backend\.env")) {
    if (Test-Path -LiteralPath "backend\.env.example") {
        Copy-Item "backend\.env.example" "backend\.env"
        Write-Host "Created backend\.env from backend\.env.example."
    }
}

$secretsMissing = $false
foreach ($line in (Get-Content -LiteralPath ".env")) {
    if ($line -match '^\s*JWT_ACCESS_SECRET\s*=\s*(change-me)?\s*$') { $secretsMissing = $true }
    if ($line -match '^\s*MEDIA_SECRET\s*=\s*(change-me)?\s*$') { $secretsMissing = $true }
}
if ($secretsMissing) {
    Write-Host ""
    Write-Host "WARNING: .env still has placeholder secrets."
    Write-Host "  Set JWT_ACCESS_SECRET and MEDIA_SECRET in .env, e.g. with:"
    Write-Host '    node -e "console.log(require(''crypto'').randomBytes(48).toString(''base64url''))"'
    Write-Host "  The stack will still start, but do this before any real use."
    Write-Host ""
}

Write-Host "Starting the backend stack$(if ($Demo) { ' (with fake camera)' })..."
& docker @composeBase @("up", "-d", "--build")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
docker compose ps

# Wait for the API through the gateway (same address the app uses).
$healthUrl = "http://localhost:3000/health"
Write-Host ""
Write-Host "Waiting for the API at $healthUrl ..."
$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $res = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 3
        if ($res.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
    Start-Sleep -Seconds 2
}

Write-Host ""
if ($ready) {
    Write-Host "Backend is up:"
    Write-Host "  API (app) ......... http://localhost:3000  (contract: http://localhost:3000/docs)"
    Write-Host "  Live video ........ http://localhost:8888"
    Write-Host "  Admin website ..... http://localhost:3001"
    Write-Host "  Postgres .......... 127.0.0.1:5432"
    if ($Demo) {
        Write-Host "  Fake camera ....... rtsp://demo-camera:8554/stall  (give a camera this RTSP address)"
    }
    Write-Host ""
    Write-Host "First time? Create the admin once:  cd backend; npm install; npm run seed; cd .."
    Write-Host "Run the app with:  .\emulator.ps1   or   .\physical.ps1"
} else {
    Write-Host "Containers started but the API is not answering $healthUrl yet."
    Write-Host "Check progress with:  docker compose logs -f api"
    exit 1
}
