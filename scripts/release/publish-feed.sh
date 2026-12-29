#!/usr/bin/env bash
# Tells installed copies about a release that is already public: the small
# update files they read, on the update-feed branch (docs/releases.md). VERSION
# and COMMIT name the release.
#
#   scripts/release/publish-feed.sh <folder from gather-files.sh> <feed>
set -euo pipefail
tools="$(cd "$(dirname "$0")/.." && pwd)"

release="$1" feed="$2" files="$1/files"

if git fetch --quiet origin update-feed 2> /dev/null; then
  git worktree add --quiet --detach "$feed" FETCH_HEAD
else
  git worktree add --quiet --orphan -b update-feed "$feed"
fi

channel=stable
if [[ "$VERSION" == *-* ]]; then channel=alpha; fi
node "$tools/release-feeds.ts" --directory "$feed" --version "$VERSION" --source-commit "$COMMIT" --channel "$channel" \
  --zip "$files/HeyGM-$VERSION-universal.zip" --dmg "$files/HeyGM-$VERSION-universal.dmg" \
  --windows "$files/HeyGM-$VERSION-windows-x64-setup.exe" --windows-zip "$files/HeyGM-$VERSION-windows-x64.zip" \
  --linux "$release/linux/manifest.json"

cd "$feed"
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git add --all
if git diff --cached --quiet; then
  echo "The update files already name $VERSION."
  exit 0
fi
git commit --quiet -m "HeyGM $VERSION"
git push origin HEAD:refs/heads/update-feed
