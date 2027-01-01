#!/usr/bin/env bash
# Builds the Windows game trial into a folder (docs/playtest.md, "Tests").
#   trial.sh <folder>                 for a Windows computer: copy the folder there and run
#                                     `node trial.cjs`, or `node trial.cjs . good deaf` for some copies
#   trial.sh <folder> --wine          for `wine64 node.exe trial.cjs` on Linux, under xvfb-run,
#                                     with a clean environment and a Windows Node 24
# Needs x86_64-w64-mingw32-gcc and npm.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../../.." && pwd)
out=$(mkdir -p "$1" && cd "$1" && pwd)
koffi=(--external:koffi)
# Wine reads past a call's own arguments, where koffi's call stack ends; Windows does not.
[ "${2:-}" != --wine ] || koffi=(--external:koffi-real "--alias:koffi=$here/wine-koffi.cjs")
x86_64-w64-mingw32-gcc -O1 -mwindows -o "$out/game.exe" "$here/game.c" -lgdi32
esbuild=$(find "$root"/node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild | tail -1)
"$esbuild" "$here/trial.ts" --bundle --platform=node --format=cjs --log-level=error \
  "--alias:@shared=$root/src/shared" "--alias:@core=$root/src/core" "${koffi[@]}" \
  "--outfile=$out/trial.cjs"
version=$(node -p "require('$root/node_modules/koffi/package.json').version")
npm install --prefix "$out" --no-save --no-package-lock --ignore-scripts --force --loglevel=error \
  "koffi@$version" "koffi-real@npm:koffi@$version" "@koromix/koffi-win32-x64@$version"
