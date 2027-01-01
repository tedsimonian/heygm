#!/usr/bin/env bash
# How a pushed branch is checked out before .github/actions/change-base looks for
# its base: its own commit, main, each batch branch and the release tags.
# A self-hosted machine may keep an earlier job's files here.
shopt -s dotglob
rm -rf -- ./*
git init -q .
git remote add origin "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY"
# The token rides this fetch alone, never the saved config, so no
# later step reads it from the checkout.
auth=$(printf 'x-access-token:%s' "$TOKEN" | base64 | tr -d '\n')
echo "::add-mask::$auth"
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="http.$GITHUB_SERVER_URL/.extraheader" GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $auth"
# Three tries, as actions/checkout makes, for a fetch the network drops.
for try in 1 2 3; do
  if git -c protocol.version=2 fetch --no-tags --no-recurse-submodules --filter=blob:none origin "$GITHUB_SHA" \
    '+refs/heads/main:refs/remotes/origin/main' \
    '+refs/heads/heygm-batch/*:refs/remotes/origin/heygm-batch/*' \
    '+refs/tags/v*:refs/tags/v*'; then
    break
  fi
  [ "$try" = 3 ] && exit 1
  sleep $((try * 10))
done
# The checkout downloads the pushed commit's files, which the
# blobless fetch left behind, so it keeps the token for that read.
git checkout -q --force -B "$GITHUB_REF_NAME" "$GITHUB_SHA"
unset GIT_CONFIG_COUNT GIT_CONFIG_KEY_0 GIT_CONFIG_VALUE_0
