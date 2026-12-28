#!/bin/bash
# check-mac-installer.sh - the Mac file a person downloads, opened as a person
# opens it (docs/mac-installer.md): copied out of the disk image into
# Applications, started, and its window's own buttons pressed.
#
# usage: check-mac-installer.sh <folder-with-the-dmg> <folder-for-pictures>
#
# Only for a throwaway Mac: it writes into /Applications.
set -euo pipefail

DIST="${1:?usage: check-mac-installer.sh <dist> <pictures>}"
PICTURES="${2:?usage: check-mac-installer.sh <dist> <pictures>}"
[[ "${GITHUB_ACTIONS:-}" == true ]] || { echo "Runs only on a throwaway Mac in GitHub Actions." >&2; exit 1; }
mkdir -p "$PICTURES"
IMAGES=("$DIST"/HeyGM-*-mac-universal.dmg)
[[ ${#IMAGES[@]} == 1 && -f "${IMAGES[0]}" ]] || { echo "Expected one disk image in $DIST" >&2; exit 1; }

VOLUME="$(mktemp -d)"
hdiutil attach "${IMAGES[0]}" -nobrowse -readonly -mountpoint "$VOLUME" >/dev/null
trap 'hdiutil detach "$VOLUME" -force >/dev/null || true' EXIT
APP=/Applications/HeyGM.app
ditto "$VOLUME/HeyGM.app" "$APP"

# A broken signature would make macOS call the app damaged, which no person can allow.
codesign --verify --deep --strict --verbose=1 "$APP"
lipo -archs "$APP/Contents/MacOS/HeyGM" | tee "$PICTURES/chips.txt"
grep -q arm64 "$PICTURES/chips.txt" && grep -q x86_64 "$PICTURES/chips.txt"
# What macOS says of an app from the internet: refused until the person allows it.
spctl --assess --type execute --verbose "$APP" 2>&1 | tee "$PICTURES/gatekeeper.txt" || true

node "$(dirname "$0")/check-mac-window.ts" "$APP/Contents/MacOS/HeyGM" "$PICTURES"
