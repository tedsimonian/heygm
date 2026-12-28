#!/usr/bin/env bash
# Makes the commit a release is built from (docs/releases.md): the next version
# in package.json and its section of CHANGELOG.md, on top of the checked-out
# version of main. It pushes that commit to the release-candidate branch and
# writes `version` and `commit` to GITHUB_OUTPUT, or nothing when everything
# here was already released.
set -euo pipefail
tools="$(cd "$(dirname "$0")/.." && pwd)"

git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

# The last release's own commit may still be missing from main: another merge
# can land first, or main can refuse the push.
last="$(git tag --list 'v*' | node "$tools/release-version.ts" newest)"
if [[ -n "$last" ]] && ! git merge-base --is-ancestor "v$last" HEAD; then
  if git merge-base --is-ancestor HEAD "v$last"; then
    echo "v$last already carries this."
    exit 0
  fi
  git merge --no-edit "v$last"
fi

version="$(node "$tools/release-version.ts" prepare --repo .)"
if [[ -z "$version" ]]; then
  echo "Everything here was already released."
  exit 0
fi
git add package.json CHANGELOG.md
git commit --quiet -m "chore(release): $version"
# A new branch each time: GitHub refuses this job's token an update that brings
# a workflow file's change to a branch, such as one merged since the last release.
git push --quiet origin --delete release-candidate 2> /dev/null || true
git push origin HEAD:refs/heads/release-candidate
{
  echo "version=$version"
  echo "commit=$(git rev-parse HEAD)"
} >> "$GITHUB_OUTPUT"
echo "The next version is $version."
