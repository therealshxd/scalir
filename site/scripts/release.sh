#!/bin/sh
# Opens a pull request that releases dev to main: dev's last pushed commit, without the files listed in
# .release-exclude (design, plans, tests, tools). main is never merged from dev, so it only ever holds
# what is built and deployed. Merging the pull request deploys it (.github/workflows/deploy.yml).
# Usage: sh scripts/release.sh [--dry-run]   Needs git and the GitHub CLI (gh), signed in.
#        --dry-run lists what main would hold and pushes nothing.
set -e
cd "$(dirname "$0")/.."
git fetch -q origin dev main
DEV=$(git rev-parse origin/dev)
git cat-file -e "$DEV:.release-exclude" 2>/dev/null || {
  echo "dev has no .release-exclude: add one (the service boilerplate's is the starting point) and push dev"
  exit 1
}
MAIN=$(git rev-parse origin/main)
if [ "$(git rev-parse HEAD)" != "$DEV" ]; then
  echo "Releasing origin/dev ($(git rev-parse --short "$DEV")), not your checkout: push dev first if it has more"
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
# dev's files in an index of our own, so the checkout is never touched
GIT_INDEX_FILE="$TMP/index"
export GIT_INDEX_FILE
git read-tree "$DEV"
git show "$DEV:.release-exclude" | sed 's/#.*//; s/[[:space:]]*$//' | grep . > "$TMP/exclude" || true
while read -r path; do
  git rm -r -q --cached --ignore-unmatch -- "$path"
done < "$TMP/exclude"
TREE=$(git write-tree)
unset GIT_INDEX_FILE

if [ "$1" = "--dry-run" ]; then
  echo "main would hold $(git ls-tree -r --name-only "$TREE" | wc -l) files:"
  git ls-tree -r --name-only "$TREE" | awk -F/ '{print (NF>1 ? $1"/" : $0)}' | sort | uniq -c
  exit 0
fi
if [ "$TREE" = "$(git rev-parse "$MAIN^{tree}")" ]; then
  echo "main already has dev's files: nothing to release"
  exit 0
fi

# What changed on dev since the last release (its commit says which dev commit it came from)
LAST=$(git log -1 --format=%B "$MAIN" | sed -n 's/^Released-from: //p' | tail -1)
SHORT=$(git rev-parse --short "$DEV")
if [ -n "$LAST" ] && git merge-base --is-ancestor "$LAST" "$DEV"; then
  CHANGES=$(git log --reverse --format='- %s' "$LAST..$DEV")
else
  CHANGES="- The first release from dev: the whole site"
fi
COMMIT=$(printf 'Release dev %s\n\n%s\n\nReleased-from: %s\n' "$SHORT" "$CHANGES" "$DEV" | git commit-tree "$TREE" -p "$MAIN")
BRANCH="release/$(date +%Y%m%d-%H%M)"
git push -q origin "$COMMIT:refs/heads/$BRANCH"
gh pr create --base main --head "$BRANCH" --title "Release dev $SHORT" --body "$(printf \
'Puts dev (%s) on main, without the files in `.release-exclude`. Merging it builds the site on GitHub and deploys it.\n\n## Changes\n%s\n' \
  "$SHORT" "$CHANGES")"
