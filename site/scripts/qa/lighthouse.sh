#!/usr/bin/env bash
# pnpm qa:lighthouse <base url> [path ...]
# Mobile Lighthouse (performance, accessibility, best practices, SEO) for each
# path, with the LCP breakdown. Uses Playwright's Chromium unless CHROME_PATH
# is set. Lighthouse is fetched on demand with pnpm dlx.
set -euo pipefail
BASE="${1:-http://localhost:3000}"; BASE="${BASE%/}"; shift || true
PATHS=("$@"); [ ${#PATHS[@]} -eq 0 ] && PATHS=(/ /about /contact)
CHROME="${CHROME_PATH:-$(node -e "console.log(require('@playwright/test').chromium.executablePath())")}"
HOST=$(node -e "console.log(new URL('$BASE').hostname)")
RULE=""
if [ "$HOST" != "localhost" ] && [ "$HOST" != "127.0.0.1" ]; then
  IP=$(node -e "require('dns').promises.lookup('$HOST',{family:4}).then(r=>console.log(r.address))")
  RULE="--host-resolver-rules='MAP $HOST $IP'"
fi
OUT=$(mktemp -d)
for P in "${PATHS[@]}"; do
  F="$OUT/report.json"
  CHROME_PATH="$CHROME" pnpm dlx lighthouse@12 "$BASE$P" --quiet --output=json --output-path="$F" \
    --chrome-flags="--headless=new --no-sandbox $RULE" >/dev/null 2>&1 || { echo "$P: lighthouse failed"; continue; }
  node -e "
const d=require('$F'); const a=d.audits; const c=d.categories
const s=Object.fromEntries(Object.entries(c).map(([k,v])=>[k,Math.round((v.score||0)*100)]))
const lcp=a['largest-contentful-paint-element']?.details?.items?.[1]?.items?.map(x=>x.phase+' '+Math.round(x.timing)+'ms').join(', ')
console.log('$P'.padEnd(30), JSON.stringify(s), '| LCP', a['largest-contentful-paint'].displayValue, lcp ? '('+lcp+')' : '')"
done
rm -rf "$OUT"
