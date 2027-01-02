#!/usr/bin/env bash
set -euo pipefail
version=$1
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
repo="$PWD/site/apt"
suite="$repo/dists/stable"
mkdir -p "$repo/pool/main" "$suite"
work=$(mktemp -d)
trap 'rm -r "$work"' EXIT
gh release download "$version" --dir "$work" --pattern "dsaudio_${version}_*.deb" --pattern 'update-linux-*.json'
node .github/verify-debs.mjs "$work" "$version"
for arch in amd64 arm64; do
  package="$work/dsaudio_${version}_$arch.deb"
  test "$(dpkg-deb -f "$package" Package)" = dsaudio
  test "$(dpkg-deb -f "$package" Version)" = "$version"
  test "$(dpkg-deb -f "$package" Architecture)" = "$arch"
  mkdir -p "$repo/pool/main/$arch" "$suite/main/binary-$arch"
  cp "$package" "$repo/pool/main/$arch/"
  index="$suite/main/binary-$arch/Packages"
  (cd "$repo" && dpkg-scanpackages "pool/main/$arch" /dev/null) > "$index"
  grep -qx 'Package: dsaudio' "$index"
  gzip -n -9 -c "$index" > "$index.gz"
done
apt-ftparchive -o APT::FTPArchive::Release::Origin=SynoApps \
  -o APT::FTPArchive::Release::Label="DS Audio" \
  -o APT::FTPArchive::Release::Suite=stable \
  -o APT::FTPArchive::Release::Codename=stable \
  -o APT::FTPArchive::Release::Components=main \
  -o APT::FTPArchive::Release::Architectures="amd64 arm64" release "$suite" > "$work/Release"
cp "$work/Release" "$suite/Release"
cp .github/apt-signing.asc "$repo/synoapps-dsaudio.asc"
# Deb822 with an embedded key limits trust to this repository (APT 2.4+).
{
  echo 'Types: deb'
  echo 'URIs: https://synoapps.github.io/ds-audio/apt/'
  echo 'Suites: stable'
  echo 'Components: main'
  echo 'Architectures: amd64 arm64'
  echo 'Signed-By:'
  sed 's/^$/./; s/^/ /' .github/apt-signing.asc
} > "$repo/synoapps-dsaudio.sources"
