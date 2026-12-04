# ClearPrep

**A local-first CELPIP practice studio for Reading, Listening, Writing, and Speaking.**

Start with a single passage, a short recording, or a full Listening test. ClearPrep keeps practice at your pace, puts explanations where you need them, and gives you a way to review your own work after the timer ends.

![ClearPrep homepage with entry points for Reading, Writing, Listening, and Speaking](docs/screenshots/01-home.jpg)

[Run it locally](#run-it-locally) · [Take the practice tour](#the-practice-tour) · [Build a question bank](#from-json-to-a-published-exercise) · [How it works](#behind-the-scenes)

## Run it locally

Install Node.js **22.12 or newer**, then run:

```sh
git clone https://github.com/roshandroids/ClearPrep.git
cd ClearPrep
npm ci
PORT=3002 npm run start:local
```

Open [ClearPrep on port 3002](http://127.0.0.1:3002). The first run builds the frontend, applies database migrations, and seeds the exercise library. The embedded PGlite database lives in `.local/clearprep`, so you can practise without Docker or a separate PostgreSQL server. Guest practice needs no account.

Press **Ctrl+C** in the running terminal to stop. To stop and relaunch from another terminal in the project directory, run `npm run restart:local`. It uses port 3002 by default and keeps your database and downloaded models on disk.

> Editing the frontend? Run `npm run build` to refresh the files served by the local app. See [the command guide](GUIDE.md) for development and database options.

## The practice tour

| Skill | What you can practise |
| --- | --- |
| Reading | Correspondence, diagrams, information, viewpoints, and a standalone bonus |
| Listening | 10 tests with six parts each and 380 questions |
| Writing | 100 email and survey prompts |
| Speaking | 52 sets with eight tasks each |

### Reading · From passage to explanation

Pick a set in the Reading library. A started set shows how much you’ve completed, so you can resume it directly from the card.

![Reading library with exercise formats, question counts, and resume actions](docs/screenshots/02-reading-library.jpg)

Open a set and answer while you read. On wider screens, the passage and questions scroll independently. Open the progress tracker to jump to an unanswered question, and start the timer whenever you’re ready.

![Reading passage and answer controls in independently scrollable panes](docs/screenshots/03-reading-practice.jpg)

Submit to see your score and question-level explanations. The review uses labels, colour, and symbols to distinguish correct, incorrect, and unanswered items.

![Reading feedback cards with answer explanations and the score tracker](docs/screenshots/04-reading-review.jpg)

### Listening · One page for the whole test

Choose **Open full test** to see all six parts on one page. Jump directly to a part, replay the passage, and listen to recorded questions beside their answer dropdowns.

![Listening library with full-test buttons and direct links to individual parts](docs/screenshots/05-listening-library.jpg)

Each part has its own score and answer review. Open the transcript after submitting where one is available. The recordings are hosted at the source media URLs, so playback needs an internet connection.

![Full Listening test with six part shortcuts and the first passage](docs/screenshots/06-listening-test.jpg)

### Writing · A draft you can return to

Choose an email or survey prompt. The editor shows a live word count against the task’s target range, and drafts are saved in your browser. Use **Copy for AI feedback** to copy the prompt and your response into the feedback tool of your choice.

![Writing task and response editor with timer and word count guidance](docs/screenshots/07-writing-workspace.jpg)

### Speaking · Prepare, respond, and listen back

Open a set and jump to any of its eight tasks. The library includes two starter sets and 50 additional sets, with written scene references for visual prompts.

![Speaking library with eight-task practice sets](docs/screenshots/08-speaking-library.jpg)

Preparing is part of the exercise. For **Comparing and Persuading**, choose between two options first, then see the alternative you’ll argue against.

![Speaking comparison task showing the selected option and alternative during preparation](docs/screenshots/09-speaking-preparation.jpg)

Start the response timer with or without recording. If you record, you can play back your answer, download it, or generate an editable transcript. Download any audio you want to keep before leaving the task.

![Speaking response countdown and the control to finish a response](docs/screenshots/09b-speaking-timer.jpg)

<details>
<summary>Enable offline Speaking transcription</summary>

Install [whisper.cpp](https://github.com/ggml-org/whisper.cpp) and download the full `large-v3` model, about 3 GB. Put the CLI at `.local/whisper/whisper-cli` and the model at `.local/whisper/ggml-large-v3.bin`. If installed elsewhere, set `WHISPER_CLI` and `WHISPER_MODEL` to their paths in `.env`.

Restart the local app. Record an answer and click **Transcribe recording**. ClearPrep converts the clip to WAV in your browser, sends it over localhost, and deletes the temporary files after processing. Whisper tries GPU acceleration and can fall back to CPU. No cloud API or key is required.

</details>

### My Practice · Pick up where you left off

Open **My Practice** to resume a Reading attempt or Writing draft and revisit scores. These drafts and results are tied to the current browser and local URL.

![My Practice cards with saved work, results, and resume controls](docs/screenshots/10-my-practice.jpg)

## From JSON to a published exercise

The admin tools are optional for guest practice. To enable them, copy `.env.example` to `.env`, set `ADMIN_PASSWORD` to a private password of at least 12 characters, and restart. Set `ADMIN_EMAIL` if you want an address other than `admin@clearprep.local`.

![Content admin overview with counts for draft, published, and archived exercises](docs/screenshots/11-admin-overview.jpg)

1. **Import.** Drop a JSON file, pick a file, or paste JSON. The importer automatically detects Reading and Writing exercises. Use the templates and generation prompts on the same page for the expected format.

   ![JSON import drop zone and paste editor](docs/screenshots/12-admin-import.jpg)

2. **Validate and save drafts.** Check the automatic preview and correct any reported errors before saving. Saving a draft puts it in the question bank.

   ![Validated Writing JSON with a live preview and the Save draft action](docs/screenshots/13-admin-preview.jpg)

3. **Find the exercise.** Use the Question bank filters to locate your draft by title, skill, format, or status.

   ![Question bank with search, filters, and published version information](docs/screenshots/14-question-bank.jpg)

4. **Publish the version.** Open the exercise and publish its draft. A published version appears in the public practice library. Editing and publishing a new version preserves the version used by earlier attempts, so those attempts can still be graded correctly.

   ![Exercise detail with version, publish, and archive controls](docs/screenshots/15-publish-version.jpg)

## Behind the scenes

| Layer | Where it lives |
| --- | --- |
| Interface | React and Vite in [`src/`](src/) |
| API and grading | Fastify in [`server/`](server/) |
| Reading and Writing bank | TypeScript starter bank and JSON packs in [`content/`](content/) |
| Listening and Speaking | Bundled content in [`content/listening/`](content/listening/) and [`content/speaking/`](content/speaking/) |
| Database | Embedded PGlite for the local runner, or PostgreSQL for a separate server |
| Progress and recordings | Reading and Writing drafts and results in browser storage. Speaking audio stays in the current tab unless downloaded. |

The Reading and Writing seed adds missing IDs and preserves existing exercises. To add Speaking sets, place JSON files in `content/speaking/` and rebuild. Each set has eight ordered tasks, and `npm run validate:speaking` checks the structure before a build.

For development with hot reload, use `./dev.sh` and open [Vite on port 5173](http://127.0.0.1:5173). If you prefer a separate PostgreSQL instance, configure `DATABASE_URL`, then run migrations and seed before starting the API. See [GUIDE.md](GUIDE.md) for the commands.

```sh
npm run validate:speaking
node --import tsx --test server/*.test.ts
npm run build
```
