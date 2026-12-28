#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p "require('./desktop/package.json').version")
out="$PWD/packages"
# Exclude Finder metadata and AppleDouble files from the app bundle.
export COPYFILE_DISABLE=1
tar -czf "$out/dsaudio-$version-darwin-universal.tar.gz" -C desktop/build/darwin-universal "DS Audio.app"
for arch in amd64 arm64; do
  dir="desktop/build/windows-$arch"
  cp "$dir/LICENSE" "$dir/DS Audio License.txt"
  tar -czf "$out/dsaudio-$version-windows-$arch.tar.gz" -C "$dir" \
    "DS Audio.exe" icon.png tray.png "DS Audio License.txt"
  cp "desktop/build/linux-$arch/dsaudio-$version-linux-$arch.tar.gz" "$out/"
done
