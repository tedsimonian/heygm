#!/usr/bin/env bash
# Writes the page of a release that has no installers: its notes, and that there
# is no download yet (docs/releases.md, "The switch"). VERSION names the release.
#
#   scripts/release/page-only.sh <out>
set -euo pipefail
tools="$(cd "$(dirname "$0")/.." && pwd)"

mkdir -p "$1"
node "$tools/release-version.ts" body --repo . --version "$VERSION" --out "$1/body.md" --no-installers
