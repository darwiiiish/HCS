# Relaunches the app on the desktop "emulator" view: an iPhone/Android frame
# shown inside Edge via the device_preview package. Run with: .\emulator.ps1
#
# The app talks to the club's API at $env:API_BASE_URL, or the development
# one on this machine (http://localhost:3000, see backend/README.md).

$env:JAVA_HOME = "D:\dev\jdk"
$env:ANDROID_HOME = "D:\dev\android-sdk"
$env:PUB_CACHE = "D:\dev\pub-cache"
$env:PATH = "D:\dev\flutter\bin;D:\dev\jdk\bin;" + $env:PATH

Set-Location $PSScriptRoot
$api = if ($env:API_BASE_URL) { $env:API_BASE_URL } else { "http://localhost:3000" }
flutter run -d edge --dart-define=API_BASE_URL=$api
