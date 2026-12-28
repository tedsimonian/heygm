#!/usr/bin/env bash
# Brings a public release's version and changelog to main (docs/releases.md).
# The release is already out, so a main that refuses this is a warning: the
# next release starts from the last one's commit and carries it along.
# VERSION and COMMIT name the release.
set -euo pipefail

git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

for _ in 1 2 3; do
  git fetch --quiet origin main
  git checkout --quiet --detach FETCH_HEAD
  if git merge --quiet --no-edit -m "chore(release): bring $VERSION to main" "$COMMIT" \
    && git push origin HEAD:main; then
    exit 0
  fi
  git merge --abort 2> /dev/null || true
done
echo "::warning::main did not take $VERSION's changelog. The next release brings it."
