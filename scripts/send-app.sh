#!/usr/bin/env bash
# Sends the full app from a finished "App package" run on GitHub to Dokploy, which only unpacks and
# starts it:  scripts/send-app.sh <run id> <applicationId>
# Reads DOKPLOY_URL and DOKPLOY_API_KEY from ~/.config/dokploy/credentials.env; they never leave this
# machine except to Dokploy. Refuses a run that didn't pass.
set -euo pipefail
run=$1 app=$2 repo=therealshxd/scalir
[ "$(gh run view "$run" -R "$repo" --json conclusion --jq .conclusion)" = success ] || { echo "Run $run didn't pass."; exit 1; }
read_key() { grep "^$1=" ~/.config/dokploy/credentials.env | cut -d= -f2- | tr -d '\r"'; }
DOKPLOY_URL=$(read_key DOKPLOY_URL) DOKPLOY_API_KEY=$(read_key DOKPLOY_API_KEY)
work=$(mktemp -d "${XDG_CACHE_HOME:-$HOME/.cache}/scalir-send.XXXXXX"); trap 'rm -rf "$work"' EXIT
gh run download "$run" -R "$repo" -n full-app -D "$work/app"
(cd "$work/app" && python3 -c "import shutil;shutil.make_archive('$work/app','zip','.')")
curl --fail-with-body -sS --max-time 600 -X POST "${DOKPLOY_URL%/}/api/application.dropDeployment" \
  -H @<(printf 'x-api-key: %s' "$DOKPLOY_API_KEY") -F "applicationId=$app" -F "zip=@$work/app.zip;type=application/zip" > /dev/null
echo "Sent the full app."
