# Relaunches the app on the desktop "emulator" view: an iPhone/Android frame
# shown inside Edge via the device_preview package. Run with: .\emulator.ps1
#
# The app talks to the live API (https://api.horsecaresolutions.com). The
# page is served on port 5050, the origin the live API lets the app call it
# from (CORS).

$env:JAVA_HOME = "D:\dev\jdk"
$env:ANDROID_HOME = "D:\dev\android-sdk"
$env:PUB_CACHE = "D:\dev\pub-cache"
$env:PATH = "D:\dev\flutter\bin;D:\dev\jdk\bin;" + $env:PATH

Set-Location $PSScriptRoot
flutter run -d edge --web-port 5050
