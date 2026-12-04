#!/usr/bin/env bash
# Runs the API on embedded PGlite (http://127.0.0.1:3001) and Vite (http://127.0.0.1:5173) together; Ctrl+C stops both.
cd "$(dirname "$0")"
trap 'kill 0' EXIT INT TERM
node --import tsx server/local.ts --dev &
npm run dev &
wait
