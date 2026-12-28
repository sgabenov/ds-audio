#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../desktop"

# MyGo cross-compiles both Linux and Windows on the same Mac that signs the DMG.
[[ $(uname -s) = Darwin ]]
# CI packages the compiled Windows binaries on Ubuntu, where NSIS is prebuilt.
defer_nsis=false
if [[ ${1:-} == --defer-nsis ]]; then
  defer_nsis=true
else
  command -v makensis >/dev/null || { echo "Install makensis for Windows installers" >&2; exit 1; }
fi
version=$(node -p "require('./package.json').version")
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
out="$PWD/build/artifacts"
mkdir -p "$out"/{macOS,Windows,Linux}
npm run build:mac
mac=build/darwin-universal
codesign --verify --deep --strict "$mac/DS Audio.app"
archs=$(lipo -archs "$mac/DS Audio.app/Contents/MacOS/DS Audio")
[[ "$archs" == *arm64* && "$archs" == *x86_64* ]]
hdiutil verify "$mac/dsaudio-$version.dmg"
cp "$mac/dsaudio-$version.dmg" "$out/macOS/"

if $defer_nsis; then
  npm run build:windows -- -skip-installer
else
  npm run build:windows
fi
npm run build:linux
for arch in amd64 arm64; do
  installer="build/windows-$arch/dsaudio-setup-$version-$arch.exe"
  deb="build/linux-$arch/dsaudio_${version}_$arch.deb"
  file "$deb" | grep -q 'Debian binary package'
  if ! $defer_nsis; then
    file "$installer" | grep -q 'PE32'
    cp "$installer" "$out/Windows/"
  fi
  cp "$deb" "$out/Linux/"
done
