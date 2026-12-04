#!/usr/bin/env bash
# Runs the API (http://127.0.0.1:3001) and Vite (http://127.0.0.1:5173) together; Ctrl+C stops both.
# DATABASE_URL in .env -> that hosted PostgreSQL (migrates and seeds it first); otherwise embedded PGlite.
cd "$(dirname "$0")"
trap 'kill 0' EXIT INT TERM
if grep -q '^DATABASE_URL=' .env 2>/dev/null; then
  (npm run migrate && npm run seed -- --guest-without-password && npm run dev:api) &
else
  node --import tsx server/local.ts --dev &
fi
npm run dev &
wait
