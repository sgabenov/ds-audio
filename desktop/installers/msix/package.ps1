# Run after the native Windows build. Only the Store signs these packages.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location "$PSScriptRoot/../.."
$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\makeappx.exe" |
    Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
if (!$makeappx) { throw 'Install the Windows 10 or 11 SDK' }
$identity = @($env:MSIX_NAME, $env:MSIX_PUBLISHER, $env:MSIX_PUBLISHER_DISPLAY_NAME)
$count = @($identity | Where-Object { $_ }).Count
if ($count -ne 0 -and $count -ne 3) { throw 'Incomplete Partner Center identity' }
$channel = if ($count -eq 3) { 'store' } else { 'test-only' }
$version = [version](Get-Content package.json -Raw | ConvertFrom-Json).version
# The first component cannot be zero and the last one belongs to the Store.
$packageVersion = '{0}.{1}.{2}.0' -f ($version.Major + 1),$version.Minor,$version.Build
Add-Type -AssemblyName System.Drawing
$icon = [System.Drawing.Image]::FromFile((Resolve-Path 'resources/icon.png').Path)
$out = New-Item -ItemType Directory -Path "build/msix-$channel" -Force
foreach ($arch in 'amd64','arm64') {
    $platform = if ($arch -eq 'amd64') { 'x64' } else { 'arm64' }
    $stage = New-Item -ItemType Directory -Path (Join-Path $env:RUNNER_TEMP "msix-$platform")
    $assets = New-Item -ItemType Directory -Path "$stage/Assets"
    foreach ($file in 'DS Audio.exe','icon.png','tray.png','remote.html','LICENSE') {
        Copy-Item "build/windows-$arch/$file" $stage
    }
    foreach ($size in 44,50,150) {
        $name = if ($size -eq 50) { 'StoreLogo' } else { "Square${size}x${size}Logo" }
        $image = [System.Drawing.Bitmap]::new($icon, $size, $size)
        $image.Save("$assets/$name.png", [System.Drawing.Imaging.ImageFormat]::Png)
        $image.Dispose()
    }
    [xml]$manifest = Get-Content "$PSScriptRoot/AppxManifest.xml" -Raw
    if ($channel -eq 'store') {
        $manifest.Package.Identity.Name = $env:MSIX_NAME
        $manifest.Package.Identity.Publisher = $env:MSIX_PUBLISHER
        $manifest.Package.Properties.PublisherDisplayName = $env:MSIX_PUBLISHER_DISPLAY_NAME
    }
    $manifest.Package.Identity.Version = $packageVersion
    $manifest.Package.Identity.ProcessorArchitecture = $platform
    $manifest.Save("$stage/AppxManifest.xml")
    $package = "$out/dsaudio-$channel-$packageVersion-$platform.msix"
    & $makeappx pack /o /d $stage.FullName /p $package
    & $makeappx unpack /o /p $package /d "$stage-unpacked"
    if ((Get-FileHash "$stage-unpacked/DS Audio.exe").Hash -ne (Get-FileHash "$stage/DS Audio.exe").Hash) {
        throw 'Packaged binary differs from Windows build'
    }
}
$icon.Dispose()
