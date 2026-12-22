#!/usr/bin/env bash
# Runs ON prod02 (cron, every 2 minutes): deploys the `production` branch when it moved.
# prod02 sits on a private network, so the server pulls instead of GitHub pushing. Only the
# "Deploy Production" workflow moves that branch, after both CI gates pass.
# Usage: pull-deploy.sh [--force]    (--force redeploys the current commit, e.g. after a failed build)
set -euo pipefail

APP=${APP:-$HOME/prod}
BACKUP_DIR=${BACKUP_DIR:-$HOME/backups/db}

# Wrapped in a function so bash reads it whole before git replaces this file.
main() {
  exec 9>"$HOME/.vju-club-deploy.lock"
  flock -n 9 || exit 0

  cd "$APP"
  git fetch -q --depth 1 origin production
  local target
  target=$(git rev-parse FETCH_HEAD)
  if [ "$target" = "$(git rev-parse HEAD)" ] && [ "${1:-}" != "--force" ]; then
    exit 0
  fi

  echo "$(date '+%F %T') Deploying $target"
  BACKUP_DIR="$BACKUP_DIR" BACKUP_TAG=predeploy "$APP/deploy/backup/backup-db.sh"
  git reset -q --hard "$target"
  # Served at /version.txt; the workflow waits for it to know this commit is live.
  echo "$target" > frontend/public/version.txt

  cd deploy
  local compose=(docker compose -f compose.prod.yml -f compose.tunnel.yml --env-file .env)
  COMPOSE_PARALLEL_LIMIT=1 "${compose[@]}" build backend frontend
  # Backend must be healthy before the new frontend (and its version.txt) goes live.
  "${compose[@]}" up -d --no-build --wait --wait-timeout 300 backend
  "${compose[@]}" up -d --no-build --remove-orphans
  docker image prune -f >/dev/null 2>&1 || true
  echo "$(date '+%F %T') Done $target"
}

main "$@"
exit
