#!/usr/bin/env bash
# Gathers one release's files from the three systems' builds into one folder,
# each with its checksum beside it, and writes the words of its GitHub page
# (docs/releases.md). VERSION names the release. A missing file stops it.
#
#   scripts/release/gather-files.sh <built> <out>
set -euo pipefail
tools="$(cd "$(dirname "$0")/.." && pwd)"

built="$1" out="$2"
mkdir -p "$out/files"

node "$tools/linux-recipes.ts" release --version "$VERSION" --packages "$built" --out "$out/linux"
grep -vx SHA256SUMS "$out/linux/assets.txt" | while read -r name; do
  cp "$out/linux/$name" "$out/files/$name"
done

cp "$built/HeyGM-$VERSION-windows-x64-setup.exe" "$built/HeyGM-$VERSION-windows-x64.zip" "$out/files/"
# The names installed copies look for (src/core/devices/publishedBuilds.ts).
cp "$built/HeyGM-$VERSION-mac-universal.dmg" "$out/files/HeyGM-$VERSION-universal.dmg"
cp "$built/HeyGM-$VERSION-mac-universal.zip" "$out/files/HeyGM-$VERSION-universal.zip"

cd "$out/files"
sha256sum -- * > "$out/SHA256SUMS"
# An installed copy reads the one beside the file it downloads.
while read -r sum name; do
  printf '%s  %s\n' "$sum" "$name" > "$name.sha256"
done < "$out/SHA256SUMS"
mv "$out/SHA256SUMS" .
cd - > /dev/null

node "$tools/release-version.ts" body --repo . --version "$VERSION" --out "$out/body.md"
ls -lh "$out/files"
