# Builds an installable release APK on this PC, without Expo's cloud.
# Needs Java 17 and the Android SDK in their default user locations.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent

$jdk = Get-ChildItem "$env:LOCALAPPDATA\Programs\Microsoft" -Directory -Filter 'jdk-17*' | Select-Object -First 1
if (-not $jdk) { throw 'Java 17 introuvable : winget install Microsoft.OpenJDK.17' }
$env:JAVA_HOME = $jdk.FullName
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NODE_ENV = 'production'

Set-Location $root
if (-not (Test-Path 'android')) { npx expo prebuild -p android --no-install }

# The native C++ builds overflow Windows' 260-character path limit from a deep folder,
# and autolinking resolves real paths, so the build runs from a mirror in a short folder.
# Only changed files are copied after the first run.
$work = 'C:\e'
robocopy $root $work /MIR /MT:16 /NFL /NDL /NJH /NJS /NP /XD "$root\android\build" "$root\android\app\build" "$root\android\.gradle" "$root\.expo" '.cxx' '.c' /XF '*.apk' | Out-Null
if ($LASTEXITCODE -ge 8) { throw 'La copie vers C:\e a échoué.' }
"sdk.dir=$($env:ANDROID_HOME -replace '\\', '/')" | Set-Content "$work\android\local.properties" -Encoding ascii

Set-Location "$work\android"
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
if ($LASTEXITCODE -ne 0) { Set-Location $root; throw 'La compilation a échoué.' }
Set-Location $root

Copy-Item "$work\android\app\build\outputs\apk\release\app-release.apk" (Join-Path $root 'entrainement.apk') -Force
Write-Host "APK prêt : $(Join-Path $root 'entrainement.apk')"
