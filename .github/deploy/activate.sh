#!/usr/bin/env bash
# Runs on the server: switch to an uploaded release, restart, and roll back if it does not answer.
set -euo pipefail
sha=${1:?usage: activate.sh <sha>}
[[ $sha =~ ^[0-9a-f]{40}$ ]] || { echo "bad release id"; exit 1; }
root=$HOME/echocv
previous=$(readlink "$root/current" || true)

switch() {
  ln -sfn "$1" "$root/current"
  pm2 startOrRestart "$root/current/ecosystem.config.cjs" --update-env
}

healthy() {
  for _ in $(seq 1 30); do
    curl -fs -o /dev/null --max-time 5 http://127.0.0.1:3000/ && return 0
    sleep 2
  done
  return 1
}

switch "$root/releases/$sha"
if ! healthy; then
  echo "release $sha does not answer"
  if [ -n "$previous" ]; then switch "$previous"; else pm2 delete echocv; fi
  exit 1
fi
pm2 save

# Keep the live release and the one before it.
find "$root/releases" -mindepth 1 -maxdepth 1 -type d ! -path "$root/releases/$sha" ! -path "${previous:-none}" -exec rm -rf {} +
