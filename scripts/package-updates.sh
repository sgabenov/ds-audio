#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
target=${1:-all}
case "$target" in
  all|darwin|windows|linux) ;;
  *) echo "Unknown platform: $target" >&2; exit 1 ;;
esac
version=$(node -p "require('./desktop/package.json').version")
out="$PWD/packages"
mkdir -p "$out"
if [[ $target == all || $target == darwin ]]; then
  # Exclude Finder metadata and AppleDouble files from the app bundle.
  export COPYFILE_DISABLE=1
  tar -czf "$out/dsaudio-$version-darwin-universal.tar.gz" -C desktop/build/darwin-universal "DS Audio.app"
fi
for arch in amd64 arm64; do
  if [[ $target == all || $target == windows ]]; then
    dir="desktop/build/windows-$arch"
    cp "$dir/LICENSE" "$dir/DS Audio License.txt"
    tar -czf "$out/dsaudio-$version-windows-$arch.tar.gz" -C "$dir" \
      "DS Audio.exe" icon.png tray.png "DS Audio License.txt"
  fi
  if [[ $target == all || $target == linux ]]; then
    cp "desktop/build/linux-$arch/dsaudio-$version-linux-$arch.tar.gz" "$out/"
  fi
done
