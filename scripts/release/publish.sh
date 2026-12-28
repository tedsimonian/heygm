#!/usr/bin/env bash
# Puts one release on GitHub (docs/releases.md): a draft first, every file into
# it, and only then public, so nobody ever meets half a release. A folder with no
# files makes a page with the notes alone. VERSION and COMMIT name the release. A
# draft an earlier try left is replaced; a public release of this version is
# never touched.
#
#   scripts/release/publish.sh <folder from gather-files.sh or page-only.sh>
set -euo pipefail

release="$1" tag="v$VERSION"

if draft="$(gh release view "$tag" --json isDraft --jq .isDraft 2> /dev/null)"; then
  if [[ "$draft" != true ]]; then
    echo "$tag is already public."
    exit 0
  fi
  gh release delete "$tag" --yes
fi

# An early version never takes the place of the newest official one.
kind=()
if [[ "$VERSION" == *-* ]]; then kind=(--prerelease); fi

shopt -s nullglob
files=("$release"/files/*)
gh release create "$tag" --draft "${kind[@]}" --target "$COMMIT" \
  --title "HeyGM $VERSION" --notes-file "$release/body.md" "${files[@]}"
gh release edit "$tag" --draft=false
echo "HeyGM $VERSION is out."
