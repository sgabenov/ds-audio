#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../desktop"

# CI selects one target. A local macOS build can still produce all installers.
target=${1:-all}
defer_nsis=false
case "$target" in
  --defer-nsis) target=all; defer_nsis=true ;;
  all|darwin|windows|linux) ;;
  *) echo "Unknown platform: $target" >&2; exit 1 ;;
esac
version=$(node -p "require('./package.json').version")
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
out="$PWD/build/artifacts"

if [[ $target == all || $target == darwin ]]; then
  [[ $(uname -s) = Darwin ]]
  npm run build:mac
  mac=build/darwin-universal
  codesign --verify --deep --strict "$mac/DS Audio.app"
  archs=$(lipo -archs "$mac/DS Audio.app/Contents/MacOS/DS Audio")
  [[ "$archs" == *arm64* && "$archs" == *x86_64* ]]
  hdiutil verify "$mac/dsaudio-$version.dmg"
  mkdir -p "$out/macOS"
  cp "$mac/dsaudio-$version.dmg" "$out/macOS/"
fi

if [[ $target == all || $target == windows ]]; then
  if $defer_nsis; then
    npm run build:windows -- -skip-installer
  else
    command -v makensis >/dev/null || { echo "Install makensis for Windows installers" >&2; exit 1; }
    npm run build:windows
    mkdir -p "$out/Windows"
    for arch in amd64 arm64; do
      installer="build/windows-$arch/dsaudio-setup-$version-$arch.exe"
      file "$installer" | grep -q 'PE32'
      cp "$installer" "$out/Windows/"
    done
  fi
fi

if [[ $target == all || $target == linux ]]; then
  npm run build:linux
  mkdir -p "$out/Linux"
  for arch in amd64 arm64; do
    deb="build/linux-$arch/dsaudio_${version}_$arch.deb"
    file "$deb" | grep -q 'Debian binary package'
    cp "$deb" "$out/Linux/"
  done
fi
