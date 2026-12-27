#!/usr/bin/env bash
# build.sh - builds the test game with the Android SDK's own tools, no Gradle.
#
# usage: build.sh <out folder> [fault]...   one APK for each fault, "good" for none
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$(mkdir -p "$1" && cd "$1" && pwd)
shift
newest() { find "$ANDROID_HOME/$1" -mindepth 1 -maxdepth 1 -name "$2" | sort -V | tail -1; }
tools=$(newest build-tools '[0-9]*')
platform=$(newest platforms 'android-[0-9]*')/android.jar
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/classes"
javac --release 11 -classpath "$platform" -d "$work/classes" "$here/Game.java" 2>&1 | grep -v -i '^note\|warning' || true
"$tools/d8" --lib "$platform" --min-api 24 --output "$work" $(find "$work/classes" -name '*.class')
keytool -genkeypair -keystore "$work/key" -storepass heygm-test -alias test -dname CN=test -keyalg RSA -validity 2 2> /dev/null
for fault in "$@"; do
  rm -rf "$work/assets" && mkdir -p "$work/assets"
  if [ "$fault" != good ]; then echo "$fault" > "$work/assets/fault.txt"; fi
  "$tools/aapt2" link -I "$platform" --manifest "$here/AndroidManifest.xml" -A "$work/assets" -o "$work/$fault.zip"
  (cd "$work" && zip -q "$fault.zip" classes.dex)
  "$tools/zipalign" -f 4 "$work/$fault.zip" "$work/$fault.aligned"
  "$tools/apksigner" sign --ks "$work/key" --ks-pass pass:heygm-test --out "$out/$fault.apk" "$work/$fault.aligned"
done
