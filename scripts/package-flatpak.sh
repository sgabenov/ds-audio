#!/usr/bin/env bash
# Standalone bundles for GitHub Releases, assembled from the same Linux build.
set -euo pipefail
cd "$(dirname "$0")/.."
id=io.github.synoapps.ds_audio
version=$(node -p "require('./desktop/package.json').version")
work=$(mktemp -d)
trap 'rm -r "$work"' EXIT
mkdir -p packages
ostree init --repo="$work/check" --mode=archive-z2
for target in amd64 arm64; do
  arch=x86_64
  if [[ $target == arm64 ]]; then arch=aarch64; fi
  src=desktop/build/linux-$target
  stage="$work/$arch"
  dest="$stage/files"
  mkdir -p "$dest/bin" "$stage/var"
  printf '[Application]\nname=%s\nruntime=org.gnome.Platform/%s/50\nsdk=org.gnome.Sdk/%s/50\n' "$id" "$arch" "$arch" > "$stage/metadata"
  install -m755 "$src/dsaudio" "$dest/bin/"
  install -m644 "$src/"{icon.png,tray.png,remote.html} "$dest/bin/"
  install -Dm644 "$src/LICENSE" "$dest/share/licenses/$id/LICENSE"
  install -Dm644 "desktop/installers/flatpak/$id.metainfo.xml" "$dest/share/metainfo/$id.metainfo.xml"
  install -Dm644 "$src/dsaudio-256x256.png" "$dest/share/icons/hicolor/256x256/apps/$id.png"
  entry="$dest/share/applications/$id.desktop"
  install -Dm644 "$src/dsaudio.desktop" "$entry"
  sed -i "s/^Icon=dsaudio$/Icon=$id/" "$entry"
  desktop-file-validate "$entry"
  flatpak build-finish --command=dsaudio --share=network --share=ipc --socket=wayland \
    --socket=fallback-x11 --socket=pulseaudio --device=dri --filesystem=xdg-music:ro \
    --talk-name=org.freedesktop.secrets --talk-name=org.kde.StatusNotifierWatcher "$stage"
  flatpak build-export "$work/repo" "$stage" stable
  bundle="packages/dsaudio-$version-$arch.flatpak"
  flatpak build-bundle --arch="$arch" --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo \
    "$work/repo" "$bundle" "$id" stable
  flatpak build-import-bundle "$work/check" "$bundle"
  ostree --repo="$work/check" ls "app/$id/$arch/stable" /files/bin/dsaudio
done
