#!/usr/bin/env bash
set -euo pipefail
# Use a private package cache and the same source file users install.
dir=$(mktemp -d)
trap 'rm -r "$dir"' EXIT
mkdir -p "$dir/lists/partial" "$dir/archives/partial"
sed "s|https://synoapps.github.io/ds-audio/apt/|file:$PWD/site/apt/|" \
  site/apt/synoapps-dsaudio.sources > "$dir/test.sources"
opts=(-o "Dir::Etc::sourcelist=$dir/test.sources" -o Dir::Etc::sourceparts=-
      -o "Dir::State::lists=$dir/lists" -o "Dir::Cache=$dir" -o "Dir::State::status=/dev/null"
      -o APT::Architectures::=amd64 -o APT::Architectures::=arm64)
apt-get "${opts[@]}" --error-on=any update
for arch in amd64 arm64; do
  apt-cache "${opts[@]}" show "dsaudio:$arch" | grep -Fx "Version: $1"
done
