# Creates the key the Android app is signed with for Google Play, once, and
# points the build at it. Run from the project folder:  .\tool\create_upload_key.ps1
#
# The key is kept OUTSIDE the project (default: your home folder) and git
# ignores android\key.properties. BACK UP THE .jks FILE AND ITS PASSWORD
# somewhere safe (a password manager and an offline copy): without them you
# cannot publish updates until Google resets the key for you.
#
# With "Play App Signing" (the default when you create the app in Play Console)
# this is only the UPLOAD key, so a lost one can be replaced; Google keeps the
# real signing key.

param(
    [string]$KeyFile = (Join-Path $HOME "hcs-keys\hcs-upload.jks"),
    [string]$Alias = "upload"
)

$env:JAVA_HOME = "D:\dev\jdk"
$env:PATH = "D:\dev\jdk\bin;" + $env:PATH

$project = Split-Path $PSScriptRoot -Parent
$properties = Join-Path $project "android\key.properties"

if (Test-Path $KeyFile) {
    Write-Host "A key already exists at $KeyFile. Not overwriting it."
    exit 1
}
if (Test-Path $properties) {
    Write-Host "$properties already exists. Not overwriting it."
    exit 1
}

function Read-Secret($prompt) {
    $secure = Read-Host $prompt -AsSecureString
    [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}

$password = Read-Secret "Choose a password for the key (12+ characters)"
$again = Read-Secret "Type it again"
if ($password -ne $again -or $password.Length -lt 12) {
    Write-Host "The passwords differ, or are shorter than 12 characters."
    exit 1
}

New-Item -ItemType Directory -Force (Split-Path $KeyFile) | Out-Null
# 25+ years of validity, as Google Play requires.
& keytool -genkeypair -v -keystore $KeyFile -alias $Alias -keyalg RSA -keysize 4096 `
    -validity 10000 -storepass $password -keypass $password `
    -dname "CN=HCS, O=Horse Care Solutions"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

@"
storeFile=$($KeyFile.Replace('\', '/'))
storePassword=$password
keyAlias=$Alias
keyPassword=$password
"@ | Set-Content -Encoding ascii $properties

Write-Host ""
Write-Host "Done. The key is $KeyFile and the build reads android\key.properties."
Write-Host "NOW back both up: the .jks file and the password."
Write-Host "Then build:  flutter build appbundle --release --dart-define=PRIVACY_POLICY_URL=https://horsecaresolutions.com/privacy"
