#!/usr/bin/env bash
# Tells Bing (and Yandex, Seznam, Naver) through IndexNow that every page in the live sitemap is
# new or changed, so they crawl it within hours instead of weeks. ChatGPT search and Copilot answer
# from Bing's index. Run after a deploy; the key file public/a063817c59a85857f86e8096d0225f58.txt proves the site is ours.
#
#   scripts/indexnow.sh
set -euo pipefail

SITE="${LIVE_URL:-https://horsecaresolutions.com}"
KEY=a063817c59a85857f86e8096d0225f58
HOST="${SITE#https://}"

curl -fsS -m 10 "$SITE/$KEY.txt" | grep -qx "$KEY" || { echo "✗ $SITE/$KEY.txt isn't live yet; deploy first." >&2; exit 1; }

# Pages and the images listed with them, so image search hears about the pictures too.
URLS="$(curl -fsS -m 15 "$SITE/sitemap.xml" | grep -oE '<(image:)?loc>[^<]*</(image:)?loc>' | sed 's/<[^>]*>//g' | sort -u)"
JSON="$(printf '%s\n' "$URLS" | python3 -c 'import json,sys; print(json.dumps({"host":sys.argv[1],"key":sys.argv[2],"keyLocation":sys.argv[3],"urlList":sys.stdin.read().split()}))' "$HOST" "$KEY" "$SITE/$KEY.txt")"

code="$(curl -s -o /dev/null -w '%{http_code}' -m 20 -H 'Content-Type: application/json; charset=utf-8' -d "$JSON" https://api.indexnow.org/indexnow)"
echo "IndexNow: $(printf '%s\n' "$URLS" | wc -l) URLs → HTTP $code (200/202 = accepted)"
[ "$code" = 200 ] || [ "$code" = 202 ]
