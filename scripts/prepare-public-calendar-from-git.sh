#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DJ_PUBLIC_CALENDAR_FEED_READ_KEY:-}" ]]; then
  echo 'The dedicated DJ calendar read key is missing.' >&2
  exit 1
fi

checkout=$(mktemp -d "${RUNNER_TEMP:?}/public-calendar.XXXXXXXX")
eval "$(env -u DJ_PUBLIC_CALENDAR_FEED_READ_KEY ssh-agent -s)" >/dev/null
trap 'ssh-agent -k >/dev/null' EXIT
printf '%s\n' "$DJ_PUBLIC_CALENDAR_FEED_READ_KEY" | env -u DJ_PUBLIC_CALENDAR_FEED_READ_KEY ssh-add - >/dev/null 2>&1 || {
  echo 'Could not load the dedicated DJ calendar read key.' >&2
  exit 1
}
unset DJ_PUBLIC_CALENDAR_FEED_READ_KEY

export GIT_SSH_COMMAND="ssh -F /dev/null -o BatchMode=yes -o ConnectTimeout=15 -o HostKeyAlgorithms=ssh-ed25519 -o StrictHostKeyChecking=yes -o GlobalKnownHostsFile=/dev/null -o UpdateHostKeys=no -o UserKnownHostsFile=\"$PWD/scripts/github-calendar-known-hosts\""
git clone --quiet --depth=1 --single-branch --branch main --no-tags --no-checkout \
  git@github.com:EazyPhe/dj-phelix-public-calendar-feed.git "$checkout/source"

entry=$(git -C "$checkout/source" ls-tree HEAD -- public-calendar.json)
if [[ "$entry" != "100644 blob "* ]]; then
  echo 'The feed branch must have a regular public-calendar.json file at its root.' >&2
  exit 1
fi
git -C "$checkout/source" cat-file blob HEAD:public-calendar.json | \
  node scripts/prepare-public-calendar.mjs --stdin --git-assets "$checkout/source"
