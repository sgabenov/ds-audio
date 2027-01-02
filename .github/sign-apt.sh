#!/usr/bin/env bash
set -euo pipefail
export GNUPGHOME
GNUPGHOME=$(mktemp -d)
trap 'gpgconf --kill gpg-agent; rm -r "$GNUPGHOME"' EXIT
key=${APT_SIGNING_KEY:?Missing APT signing key}
unset APT_SIGNING_KEY
gpg --batch --import <<<"$key"
unset key
cd site/apt
gpg --batch --dearmor --output "$GNUPGHOME/public.gpg" synoapps-dsaudio.asc
cd dists/stable
gpg --batch --digest-algo SHA256 --clearsign --output InRelease Release
gpg --batch --digest-algo SHA256 --armor --detach-sign --output Release.gpg Release
gpgv --keyring "$GNUPGHOME/public.gpg" InRelease
gpgv --keyring "$GNUPGHOME/public.gpg" Release.gpg Release
