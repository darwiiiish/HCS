# Runs the end-to-end journeys (integration_test/app_journey_test.dart).
#
#   .\e2e.ps1            on this machine alone: about 15 seconds, no phone needed
#   .\e2e.ps1 -Phone     on the USB-connected phone: the first run builds the
#                        Android app (minutes), later runs are much quicker, and
#                        it also runs the real 3D stable test
#
# The servers are replaced by the fixtures the widget tests use, so no account
# is needed and nothing live is touched. The phone's saved language and theme
# are put back when the run ends.
param([switch]$Phone)

$env:JAVA_HOME = "D:\dev\jdk"
$env:ANDROID_HOME = "D:\dev\android-sdk"
$env:PUB_CACHE = "D:\dev\pub-cache"
$env:PATH = "D:\dev\flutter\bin;D:\dev\jdk\bin;" + $env:PATH

Set-Location $PSScriptRoot

if (-not $Phone) {
    flutter test test/e2e_headless_test.dart
    exit $LASTEXITCODE
}

$devices = flutter devices --machine 2>$null | Out-String | ConvertFrom-Json
$device = $devices | Where-Object { -not $_.emulator -and $_.targetPlatform -match '^(android|ios)' } | Select-Object -First 1
if (-not $device) {
    Write-Host "No phone found. Plug it in, turn on USB debugging and tap Allow on the phone."
    exit 1
}
Write-Host "Running the journeys on $($device.name) ($($device.id)). Keep the phone unlocked."
flutter test integration_test/app_journey_test.dart -d $device.id
exit $LASTEXITCODE
