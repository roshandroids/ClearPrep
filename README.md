# ClearPrep

A local-first CELPIP Reading and Writing practice site. Guest responses, drafts, deadlines and reviews stay in the current browser. PostgreSQL stores the exercise bank, immutable content versions and admin sessions. Writing feedback uses a copyable packet for an external AI tool.

For a short install, start and stop reference, see [GUIDE.md](GUIDE.md).

## Local setup

Install Node.js 22.12 or newer and run these commands from the project directory.

```sh
npm ci
cp .env.example .env
docker compose up -d --wait
npm run migrate
npm run seed
```

Before seeding, set `ADMIN_PASSWORD` in `.env` to a private password of at least 12 characters. The default login email is `admin@clearprep.local`. Set `ADMIN_EMAIL` before the first seed to choose another address. To reset that account's password locally, change `ADMIN_PASSWORD` and run the seed again with the same email. For an existing PostgreSQL instance, set `DATABASE_URL` and skip Docker. Use a dedicated local database.

For development, run `npm run dev:api` and `npm run dev` in separate terminals. Open http://127.0.0.1:5173. For the single-origin local build, run:

```sh
npm test
npm run build
npm start
```

Open http://127.0.0.1:3001. Sign in at `/admin`. The server binds to loopback by default. Fastify serves both API and built frontend routes. To test production on the same port, stop the development API first.

## Content

The seed provides 50 scored Reading items across two 11-item Correspondence sets, an 8-item diagram set, a 9-item information set, a 10-item viewpoints set and a separate single-item bonus. Writing has 25 email tasks and 25 survey tasks.

Extra exercise packs live in `content/*.json` (same format as the admin import). `npm run seed` validates them and adds any exercise whose ID is not in the database yet. The current packs add 50 Reading sets (13 Correspondence, 12 Apply a Diagram, 12 Reading for Information, 13 Reading for Viewpoints) and 50 Writing prompts (25 email, 25 survey) with `claude-*` IDs.

In the admin dashboard, open **Import JSON** for downloadable examples and generation prompts. Validate and preview a single exercise or a batch, save it as drafts, then publish through the question bank. Edit the JSON of an existing exercise to save a new version. Publishing switches the active version. Archiving removes the exercise from the library. Previously started exercises use their local snapshot and can still be graded against their original published version.

Run `npm test` to check seed counts, validation errors, answer-key omission and unauthenticated admin access.

## Run without Docker or a PostgreSQL server

```sh
npm ci
npm run start:local
```

This uses PGlite, an embedded PostgreSQL engine. It creates a persistent database in the ignored `.local/clearprep` directory, applies migrations, and seeds the library on first start. Existing content edits are preserved on restart. It uses the same application and SQL schema as the server-backed setup, with a separate database.

Open http://127.0.0.1:3001. If that port is already occupied, stop the previous ClearPrep process or run `PORT=3002 npm run start:local` and open http://127.0.0.1:3002. Guest practice works without credentials. To enable the admin dashboard, create `.env` from `.env.example`, set `ADMIN_PASSWORD` to at least 12 characters, and restart.
