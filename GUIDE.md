# ClearPrep: install, start and stop

Quick reference for running the project on your machine. The README has the architecture and content details.

## 1. Install (once)

Requirements: Node.js 22.12 or newer and npm.

```sh
git clone https://github.com/roshandroids/ClearPrep.git
cd ClearPrep
npm ci
```

Optional: copy the env template and edit it.

```sh
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | 12+ characters. Needed to sign in at `/admin`. Guest practice works without it. |
| `ADMIN_EMAIL` | Admin login email. Default `admin@clearprep.local`. |
| `DATABASE_URL` | A hosted or local PostgreSQL. If unset, the embedded database is used. |
| `PORT` | API port. Default `3001`. |

## 2. Choose how to run it

| Mode | Command | Open | Use when |
| --- | --- | --- | --- |
| Development (hot reload) | `./dev.sh` | http://127.0.0.1:5173 | Editing code. Starts API and Vite together. |
| Single process | `npm run start:local` | http://127.0.0.1:3001 | Just using the app. Builds the frontend on first run. |
| Production build | `npm run build && npm start` | http://127.0.0.1:3001 | Needs `DATABASE_URL`. |

### Database for each mode

- **No `DATABASE_URL`:** `./dev.sh` and `npm run start:local` use embedded PGlite. Data is stored in `.local/` (git-ignored). Nothing else to install.
- **With `DATABASE_URL`:** `./dev.sh` uses that database. It runs `npm run migrate` and `npm run seed -- --guest-without-password` first. For a free hosted database, create a project on Neon or Supabase and paste the direct connection string, including `?sslmode=require`:

  ```sh
  echo 'DATABASE_URL=postgresql://USER:PASS@HOST/neondb?sslmode=require' >> .env
  ```

- **Local PostgreSQL in Docker:** `docker compose up -d --wait`, then `npm run migrate && npm run seed`. The seed needs `ADMIN_PASSWORD` set.

Starting any mode seeds the library. Seeding only adds exercises whose ID is missing, so restarting after pulling new `content/*.json` loads the new exercises and leaves edited ones alone.

## 3. Stop

- **Foreground (normal):** press `Ctrl+C` in the terminal. `./dev.sh` stops both the API and Vite.
- **A process left running** (closed terminal, crash): find and stop whatever holds the ports.

  ```sh
  lsof -nP -iTCP:3001 -iTCP:5173 -sTCP:LISTEN
  kill <PID>
  ```

- **Docker database:** `docker compose down`. Add `-v` to also delete its data.

## 4. Restart and reset

- **Restart:** stop, then run the same start command again.
- **Reset the embedded database** (loses edits and admin changes): stop the server, then

  ```sh
  rm -rf .local
  ```

- **Rebuild the frontend** for single-process mode: `rm -rf dist`, then `npm run start:local`.

## 5. Verify

```sh
npm test
npx tsc --noEmit
```

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| "The practice database is unavailable" | The API cannot reach a database. Use `./dev.sh` without `DATABASE_URL` (embedded) or fix `DATABASE_URL`. |
| `EADDRINUSE ... 3001` | Another API is running. Stop it (section 3) or run with `PORT=3002`. If you change the port, Vite's proxy reads `PORT` from `.env`. |
| `Found another Vite dev process ... (PID n)` | Vite is already running. Stop that process, then start again. |
| "ClearPrep's local database is already running" | Another embedded-database process owns `.local/`. Stop it before starting. |
| `_nvm_lazy_load` or "maximum nested function level" | A broken shell `npm`/`node` wrapper. Run `unset -f npm node npx` in that terminal. |
| Admin sign-in rejected | Set `ADMIN_PASSWORD` (12+ characters) in `.env`, then restart. Changing it and restarting resets the admin password. |
| New exercises are missing | Restart so the seed runs again. |
