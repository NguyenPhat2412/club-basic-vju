#!/usr/bin/env bash
# Idempotently installs /etc/nginx/snippets/vju-security-dedupe.conf and includes it
# inside the target VJU site config, rolling back safely if nginx -t fails.
set -euo pipefail

SITE_FILE="${1:-/etc/nginx/sites-available/vju-club}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SNIPPET_SRC="$SCRIPT_DIR/vju-security-dedupe.conf"
SNIPPET_DST="/etc/nginx/snippets/vju-security-dedupe.conf"

if [ ! -f "$SNIPPET_SRC" ] || [ ! -f "$SITE_FILE" ]; then
  exit 0
fi

install -d -m 755 /etc/nginx/snippets
CHANGED=0
if ! cmp -s "$SNIPPET_SRC" "$SNIPPET_DST" 2>/dev/null; then
  install -m 644 "$SNIPPET_SRC" "$SNIPPET_DST"
  CHANGED=1
fi

BACKUP="${SITE_FILE}.pre-dedupe.bak"
if ! grep -q "vju-security-dedupe.conf" "$SITE_FILE"; then
  cp -a "$SITE_FILE" "$BACKUP"
  awk '
    { print }
    /include \/etc\/nginx\/snippets\/vju-cloudflare-real-ip\.conf;/ {
      print "    include /etc/nginx/snippets/vju-security-dedupe.conf;"
    }
  ' "$BACKUP" > "$SITE_FILE"
  CHANGED=1
fi

if [ "$CHANGED" -eq 1 ]; then
  if nginx -t >/dev/null 2>&1; then
    systemctl reload nginx || nginx -s reload
    rm -f "$BACKUP"
  else
    echo "WARNING: nginx -t failed after security-dedupe update; restoring $SITE_FILE" >&2
    [ -f "$BACKUP" ] && mv -f "$BACKUP" "$SITE_FILE"
    exit 1
  fi
fi
