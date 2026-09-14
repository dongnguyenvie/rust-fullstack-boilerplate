#!/usr/bin/env bash
# Rebase the current worker branch on origin/master and push it to master.
# The origin is a bare repo that rejects non-fast-forward pushes, so workers on
# different machines take turns: a rejected push fetches, rebases and retries.
set -euo pipefail

branch=$(git branch --show-current)
if [ -z "$branch" ] || [ "$branch" = "master" ]; then
  echo "hf-sync: run this from a worker branch, not master" >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "hf-sync: commit or stash your changes first" >&2
  exit 1
fi

for attempt in 1 2 3 4 5; do
  git fetch -q origin
  git rebase origin/master
  if git push -q origin "HEAD:master"; then
    git push -q -f origin "HEAD:$branch"
    echo "hf-sync: master is now at $(git rev-parse --short HEAD)"
    exit 0
  fi
  echo "hf-sync: master moved, retrying ($attempt)..."
  sleep $((attempt * 2))
done

echo "hf-sync: could not push after 5 attempts" >&2
exit 1
