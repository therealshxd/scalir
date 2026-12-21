#!/usr/bin/env bash
# Sends the packages of a finished "Site" run on GitHub to Dokploy, which only unpacks and starts them.
#   scripts/send-site.sh <run id> <site applicationId> <full app applicationId>
# Reads DOKPLOY_URL and DOKPLOY_API_KEY from ~/.config/dokploy/credentials.env; they never leave this
# machine except to Dokploy. Refuses a run that didn't pass.
set -euo pipefail
run=$1 site=$2 app=$3 repo=therealshxd/scalir
[ "$(gh run view "$run" -R "$repo" --json conclusion --jq .conclusion)" = success ] || { echo "Run $run didn't pass."; exit 1; }
read_key() { grep "^$1=" ~/.config/dokploy/credentials.env | cut -d= -f2- | tr -d '\r"'; }
DOKPLOY_URL=$(read_key DOKPLOY_URL) DOKPLOY_API_KEY=$(read_key DOKPLOY_API_KEY)
work=$(mktemp -d "${XDG_CACHE_HOME:-$HOME/.cache}/scalir-send.XXXXXX"); trap 'rm -rf "$work"' EXIT
send() {
  gh run download "$run" -R "$repo" -n "$1" -D "$work/$1"
  (cd "$work/$1" && python3 -c "import shutil;shutil.make_archive('$work/$1','zip','.')")
  curl --fail-with-body -sS --max-time 600 -X POST "${DOKPLOY_URL%/}/api/application.dropDeployment" \
    -H @<(printf 'x-api-key: %s' "$DOKPLOY_API_KEY") -F "applicationId=$2" -F "zip=@$work/$1.zip;type=application/zip" > /dev/null
  echo "Sent $1."
}
send full-app "$app"
send site "$site"
