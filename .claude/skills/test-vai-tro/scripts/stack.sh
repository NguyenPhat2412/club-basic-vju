#!/usr/bin/env bash
# Disposable local stack for role testing. Usage: stack.sh up|sync|accounts|down
set -euo pipefail
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
dir=/tmp/vju-test
db=vju-test-db

sync() {
  mkdir -p "$dir"
  (cd backend/springboot && ./mvnw -q compile dependency:build-classpath -Dmdep.outputFile="$dir/cp.txt")
  rsync -a --delete backend/springboot/target/classes/ "$dir/classes/"
  rsync -a --delete --exclude .next --exclude coverage frontend/ "$dir/frontend/"
}

case "${1:-}" in
  up)
    docker run -d --rm --name "$db" -e POSTGRES_DB=club -e POSTGRES_USER=club -e POSTGRES_PASSWORD=club_local \
      -p 127.0.0.1:55999:5432 postgres:16-alpine >/dev/null
    sync
    echo "Sẵn sàng. Mở test-backend và test-frontend." ;;
  sync) sync ;;
  accounts)
    for _ in $(seq 60); do
      docker exec "$db" psql -U club -d club -Atc "SELECT 1 FROM users WHERE email = 'student@vju.club'" 2>/dev/null | grep -q 1 && break
      sleep 2
    done
    docker exec -i "$db" psql -q -v ON_ERROR_STOP=1 -U club -d club < "$(dirname "$0")/accounts.sql"
    echo "Đã tạo tài khoản." ;;
  down)
    docker stop "$db" >/dev/null 2>&1 || true
    rm -rf "$dir"
    echo "Đã dọn." ;;
  *) echo "Usage: $0 up|sync|accounts|down" >&2; exit 2 ;;
esac
