#!/usr/bin/env bash
# Runs the project gates in parallel and prints one line per gate. Usage: gates.sh [--backend]
set -uo pipefail
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
logs=$(mktemp -d)
venv="${TMPDIR:-/tmp}/vju-contract-venv"

gate() { # name, command...
  local name=$1; shift
  if "$@" >"$logs/$name.log" 2>&1; then echo "ĐẠT   $name"; else echo "HỎNG  $name -> $logs/$name.log"; touch "$logs/failed"; fi
}
contract() {
  [ -x "$venv/bin/python" ] || python3 -m venv "$venv"
  "$venv/bin/python" -c 'import yaml' 2>/dev/null || "$venv/bin/pip" -q install pyyaml
  "$venv/bin/python" -m unittest discover -s docs/api/tests
}
frontend() { npm --prefix frontend run --silent "$1"; }
backend() { cd backend/springboot && ./mvnw test; }

gate hop-dong-api contract &
gate lint frontend lint &
gate typecheck frontend typecheck &
gate test-frontend frontend test &
[ "${1:-}" = "--backend" ] && gate test-backend backend &
wait

grep -hE '^# (pass|fail) |^Ran [0-9]+ tests' "$logs"/*.log
[ -f "$logs/test-backend.log" ] && grep 'Tests run:' "$logs/test-backend.log" | tail -1
[ ! -e "$logs/failed" ]
