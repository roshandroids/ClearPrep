#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")/.."
project_dir=$(pwd -P)
socket_path="$project_dir/.local/.s.PGSQL.5432"
export PORT="${PORT:-3002}"

if [[ ! "$PORT" =~ ^[1-9][0-9]{0,4}$ ]] || (( PORT > 65535 )); then
  echo "Set PORT to a number from 1 to 65535." >&2
  exit 1
fi

socket_owners() {
  { lsof -nP -U -Fpn || true; } | awk -v socket="$socket_path" '
    /^p/ { pid=substr($0, 2) }
    /^n/ && substr($0, 2)==socket { print pid }
  ' | sort -u
}

port_owners() {
  lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN | sort -u || true
}

is_project_process() {
  local pid="$1" entry="$2" cwd command
  cwd=$(lsof -a -p "$pid" -d cwd -Fn | sed -n 's/^n//p')
  command=$(ps -p "$pid" -o command=)
  [[ "$cwd" == "$project_dir" && " $command " == *" $entry "* ]]
}

database_pids=$(socket_owners)
web_pids=$(port_owners)

for pid in $database_pids; do
  if ! is_project_process "$pid" server/local.ts; then
    echo "Could not verify that PID $pid is ClearPrep's local database. Restart cancelled." >&2
    exit 1
  fi
done
for pid in $web_pids; do
  if ! is_project_process "$pid" server/index.ts; then
    echo "Port $PORT is occupied by another process (PID $pid). Restart cancelled." >&2
    exit 1
  fi
done

for pid in $database_pids; do
  echo "Stopping ClearPrep's local database and server (PID $pid)…"
  kill -TERM "$pid"
done
if [[ -z "$database_pids" ]]; then
  for pid in $web_pids; do
    echo "Stopping ClearPrep's web server (PID $pid)…"
    kill -TERM "$pid"
  done
fi

for (( attempt=0; attempt<30; attempt++ )); do
  if [[ -z "$(socket_owners)" && -z "$(port_owners)" ]]; then
    echo "Starting ClearPrep on port ${PORT}…"
    exec npm run start:local
  fi
  sleep 1
done

echo "ClearPrep's database socket or port $PORT is still in use after 30 seconds. Restart cancelled." >&2
exit 1
