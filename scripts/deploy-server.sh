#!/usr/bin/env bash
# Builds the landing page from a clean checkout of committed code and, unless --build-only,
# swaps it into ~/apps/site, which the gateway serves at horsecaresolutions.com.
#
#   scripts/deploy-server.sh                 # build and deploy HEAD
#   scripts/deploy-server.sh --build-only    # build HEAD and check it, deploy nothing
#   scripts/deploy-server.sh origin/landing  # build and deploy another ref
#
# Building from a checkout, not from this folder, keeps uncommitted work (yours or another
# session's) off the live site. Node runs in Docker; the server needs no Node of its own.
set -euo pipefail

BUILD_ONLY=0
REF=HEAD
for arg in "$@"; do
  case "$arg" in
    --build-only) BUILD_ONLY=1 ;;
    *) REF="$arg" ;;
  esac
done

REPO="$(cd "$(dirname "$0")/.." && pwd)"
SITE="${SITE_DIR:-$HOME/apps/site}"
BACKUPS="${BACKUP_DIR:-$HOME/backups/site}"
LIVE_URL="${LIVE_URL:-https://horsecaresolutions.com}"
API_URL="${NEXT_PUBLIC_API_URL:-https://api.horsecaresolutions.com}"
STAMP="$(date +%Y%m%d-%H%M%S)"
WORK="$(mktemp -d)"
trap 'git -C "$REPO" worktree remove --force "$WORK/src" >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT

COMMIT="$(git -C "$REPO" rev-parse --short "$REF")"
echo "› Building $REF ($COMMIT) in a clean checkout"
git -C "$REPO" worktree add --detach --quiet "$WORK/src" "$REF"

docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -e STATIC_EXPORT=1 -e NEXT_TELEMETRY_DISABLED=1 \
  -e NEXT_PUBLIC_API_URL="$API_URL" -v "$WORK/src":/app -w /app node:22-alpine \
  sh -c "npm ci --no-audit --no-fund --loglevel=error && npm run build" | grep -vE "^npm notice" | tail -25

OUT="$WORK/src/out"
for f in en.html ar.html en/blog.html robots.txt sitemap.xml 404.html; do
  [ -s "$OUT/$f" ] || { echo "✗ The build is missing $f; nothing was deployed." >&2; exit 1; }
done
# Files the live site serves that the build must keep, such as Search Console's verification file.
for f in "$SITE"/google*.html; do
  [ -e "$f" ] && { [ -e "$OUT/$(basename "$f")" ] || { echo "✗ The build drops $(basename "$f"); add it to public/." >&2; exit 1; }; }
done
echo "✓ Build looks complete ($(find "$OUT" -name '*.html' | wc -l) pages)"

if [ "$BUILD_ONLY" = 1 ]; then echo "› --build-only: the live site is unchanged"; exit 0; fi

mkdir -p "$BACKUPS"
tar czf "$BACKUPS/site-$STAMP.tgz" -C "$(dirname "$SITE")" "$(basename "$SITE")"
echo "✓ Backed up the live site to $BACKUPS/site-$STAMP.tgz"
# _worker.js and _routes.json are for Cloudflare Pages, not this server.
rsync -a --delete --exclude _worker.js --exclude _routes.json "$OUT/" "$SITE/"
echo "✓ Deployed $COMMIT"

for path in /en /ar /en/blog /ar/blog /sitemap.xml /robots.txt; do
  code="$(curl -s -o /dev/null -w '%{http_code}' -m 15 "$LIVE_URL$path")"
  echo "  $path → $code"
  [ "$code" = 200 ] || { echo "✗ $path is not 200. To roll back: rm -rf $SITE/* && tar xzf $BACKUPS/site-$STAMP.tgz -C $(dirname "$SITE")" >&2; exit 1; }
done
echo "✓ Live checks passed. To roll back: rm -rf $SITE/* && tar xzf $BACKUPS/site-$STAMP.tgz -C $(dirname "$SITE")"
