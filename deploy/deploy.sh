#!/usr/bin/env bash
# Ships the committed tree of a git ref to the VPS and (re)starts the stack there.
# Usage: deploy/deploy.sh [user@host] [git-ref]     (defaults: root@160.22.123.184 main)
# Needs SSH key access to the host and /srv/vju-club/deploy/.env present on it.
set -euo pipefail
HOST=${1:-root@160.22.123.184}
REF=${2:-main}
APP=/srv/vju-club
cd "$(git rev-parse --show-toplevel)"
echo "Deploying $(git rev-parse --short "$REF") to $HOST:$APP"
ssh "$HOST" "mkdir -p $APP/releases && test -f $APP/deploy/.env || { echo 'missing $APP/deploy/.env' >&2; exit 1; }"
git archive --format=tar "$REF" | ssh "$HOST" "rm -rf $APP/releases/next && mkdir -p $APP/releases/next && tar -x -C $APP/releases/next"
ssh "$HOST" "flock /var/lock/vju-club-deploy.lock bash -c 'set -e
  cp $APP/deploy/.env $APP/releases/next/deploy/.env
  install -d -m 700 $APP/bin
  install -m 700 $APP/releases/next/deploy/backup/backup-db.sh $APP/releases/next/deploy/backup/restore-db.sh $APP/releases/next/deploy/monitoring/healthcheck.sh $APP/bin/
  install -m 644 $APP/releases/next/deploy/backup/vju-club-backup.cron /etc/cron.d/vju-club-backup
  install -m 644 $APP/releases/next/deploy/monitoring/vju-club-healthcheck.cron /etc/cron.d/vju-club-healthcheck
  BACKUP_TAG=predeploy $APP/bin/backup-db.sh || echo \"INFO: skipping pre-deploy DB dump (postgres not yet initialized)\"
  cd $APP/releases/next/deploy
  # Build sequentially with explicit RAM caps so the shared 8GB VPS never thrashes swap.
  COMPOSE_PARALLEL_LIMIT=1 docker compose -f compose.prod.yml --env-file .env build --memory 1536m backend
  COMPOSE_PARALLEL_LIMIT=1 docker compose -f compose.prod.yml --env-file .env build --memory 1792m frontend
  docker compose -f compose.prod.yml --env-file .env up -d --no-build --remove-orphans
  docker image prune -f >/dev/null 2>&1 || true
  cd $APP/releases && rm -rf previous && { [ -d current ] && mv current previous || true; } && mv next current
  bash $APP/releases/current/deploy/nginx/sync-security-dedupe.sh /etc/nginx/sites-available/vju-club || true
  grep -q \"api/v1/ws\" /etc/nginx/sites-available/vju-club 2>/dev/null || echo \"WARNING: /etc/nginx/sites-available/vju-club is missing api/v1/ws WebSocket Upgrade block\" >&2
  docker compose -f $APP/releases/current/deploy/compose.prod.yml --env-file $APP/deploy/.env ps'"
