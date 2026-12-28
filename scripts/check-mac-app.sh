#!/bin/bash
# check-mac-app.sh - the packed Mac app, opened as a person opens it
# (docs/mac-app.md): copied into Applications, out of the disk image when the
# build made one, started, and its window's own buttons pressed.
#
# usage: check-mac-app.sh <electron-builder's folder> <folder-for-pictures>
#
# Only for a throwaway Mac: it writes into /Applications.
set -euo pipefail

DIST="${1:?usage: check-mac-app.sh <dist> <pictures>}"
PICTURES="${2:?usage: check-mac-app.sh <dist> <pictures>}"
[[ "${GITHUB_ACTIONS:-}" == true ]] || { echo "Runs only on a throwaway Mac in GitHub Actions." >&2; exit 1; }
mkdir -p "$PICTURES"
APP=/Applications/HeyGM.app
IMAGE="$(find "$DIST" -maxdepth 1 -name 'HeyGM-*-mac-universal.dmg')"
if [[ -n "$IMAGE" ]]; then
  VOLUME="$(mktemp -d)"
  hdiutil attach "$IMAGE" -nobrowse -readonly -mountpoint "$VOLUME" >/dev/null
  trap 'hdiutil detach "$VOLUME" -force >/dev/null || true' EXIT
  ditto "$VOLUME/HeyGM.app" "$APP"
else
  ditto "$DIST/mac-universal/HeyGM.app" "$APP"
fi

# A broken signature would make macOS call the app damaged, which no person can allow.
codesign --verify --deep --strict --verbose=1 "$APP"
lipo -archs "$APP/Contents/MacOS/HeyGM" | tee "$PICTURES/chips.txt"
grep -q arm64 "$PICTURES/chips.txt" && grep -q x86_64 "$PICTURES/chips.txt"
# What macOS says of an app from the internet: refused until the person allows it.
spctl --assess --type execute --verbose "$APP" 2>&1 | tee "$PICTURES/gatekeeper.txt" || true

# GitHub's Mac starts with a screen the window fills, where Maximize has nothing to do.
swift - <<'SWIFT'
import CoreGraphics
let screen = CGMainDisplayID()
let modes = (CGDisplayCopyAllDisplayModes(screen, nil) as! [CGDisplayMode]).filter { $0.isUsableForDesktopGUI() }
let largest = modes.max { $0.width * $0.height < $1.width * $1.height }!
var change: CGDisplayConfigRef?
CGBeginDisplayConfiguration(&change)
CGConfigureDisplayWithDisplayMode(change, screen, largest, nil)
CGCompleteDisplayConfiguration(change, .forSession)
print("The screen is \(CGDisplayPixelsWide(screen)) by \(CGDisplayPixelsHigh(screen)).")
SWIFT

node "$(dirname "$0")/check-mac-window.ts" "$APP/Contents/MacOS/HeyGM" "$PICTURES"
