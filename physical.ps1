# Builds and runs the app on a physical phone connected over USB (not an
# emulator, not the desktop preview). Plug the phone in, make sure USB
# debugging is on and you've accepted the "Allow USB debugging?" prompt on
# the device, then run: .\physical.ps1
#
# The app talks to the club's API at $env:API_BASE_URL. Without one it uses
# the development API on this machine: `adb reverse` makes the phone's own
# localhost:3000 (and :8888, the camera relay) reach this computer's, over
# the USB cable.

$env:JAVA_HOME = "D:\dev\jdk"
$env:ANDROID_HOME = "D:\dev\android-sdk"
$env:PUB_CACHE = "D:\dev\pub-cache"
$env:PATH = "D:\dev\flutter\bin;D:\dev\jdk\bin;" + $env:PATH

Set-Location $PSScriptRoot

function Get-PhysicalDevices {
    $json = flutter devices --machine 2>$null | Out-String
    $devices = $json | ConvertFrom-Json
    # A "physical" device here means: not the emulator flag, and not one of
    # the desktop/browser targets flutter also reports (windows, edge, ...).
    return $devices | Where-Object {
        -not $_.emulator -and $_.targetPlatform -match '^(android|ios)'
    }
}

Write-Host "Looking for a phone over USB..."

$device = $null
$attempts = 0
while (-not $device -and $attempts -lt 15) {
    $physical = Get-PhysicalDevices
    if ($physical) {
        if ($physical.Count -gt 1) {
            Write-Host "Multiple phones detected:"
            $physical | ForEach-Object { Write-Host "  - $($_.name) ($($_.id))" }
            Write-Host "Launching the device picker..."
            flutter run --dart-define=API_BASE_URL=$(if ($env:API_BASE_URL) { $env:API_BASE_URL } else { "http://10.0.2.2:3000" })
            exit $LASTEXITCODE
        }
        $device = $physical
    } else {
        $attempts++
        Start-Sleep -Seconds 2
    }
}

if (-not $device) {
    Write-Host "No phone found after waiting. Check that:"
    Write-Host "  - The USB cable is connected and supports data (not charge-only)"
    Write-Host "  - USB debugging is enabled in Developer Options"
    Write-Host "  - You tapped 'Allow' on the 'Allow USB debugging?' prompt on the phone"
    exit 1
}

$api = $env:API_BASE_URL
if (-not $api) {
    # The API, and the media relay's live camera video.
    adb -s $device.id reverse tcp:3000 tcp:3000 | Out-Null
    adb -s $device.id reverse tcp:8888 tcp:8888 | Out-Null
    $api = "http://localhost:3000"
}

Write-Host "Running on $($device.name) ($($device.id)) against $api..."
flutter run -d $device.id --dart-define=API_BASE_URL=$api
