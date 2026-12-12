# Chit: floor notes & shift handover

**Chit** is a full-stack notes app for warehouse and factory teams. Supervisors write shift handovers, incident reports, stock discrepancies and SOPs, and the next shift sees them in one searchable place instead of on paper or in WhatsApp threads.

It's built for the sudu.ai Full Stack Web Developer pre-task. The core is plain **CRUD of notes (title + content)**. Everything else sits on top of that core.

> **Live demo:** https://chit-production-221e7a72.up.railway.app
> **Stack:** Vue 3 · Tailwind CSS 4 · Node.js / Express 5 · SQLite (MySQL-ready through Knex) · Docker

![Chit with the shift briefing](docs/briefing.png)

<details><summary>Light theme</summary>

![Chit light theme](docs/light.png)
</details>

---

## Why this idea

sudu.ai builds an AI-integrated ERP (WMS + MES) for warehouses and manufacturers. One problem it targets is **manual, scattered tracking on the floor**. Between shifts, important context lives in people's heads, on whiteboards, or in chat groups:

- "SO-10293 is still 18 lines short because SKU-PAL-4410 hasn't arrived."
- "Bin A-03-2 is blocked by returns."
- "Forklift FL-07's battery was swapped at 02:40."

Chit turns those notes into structured, searchable records. It also **detects ERP references inside free text** (orders, SKUs, bin locations, equipment) and links notes to the records they mention, which is a small, dependency-free taste of the "AI agent reads your operations" idea behind sudu.ai.

## Features

**Required CRUD**
- ✍️ **Create** a note with a title and content (`N` shortcut, `Ctrl/⌘+Enter` to save)
- 📋 **Read** all notes in a responsive card grid (1, 2 or 3 columns)
- 🔄 **Update** any note in an editor dialog, with an "Unsaved" indicator and a discard-changes guard
- 🗑️ **Delete** with a confirmation dialog (focus starts on *Cancel*), plus a 7-second **Undo**

**Built around how sudu.ai's customers work**
- ✦ **AI shift briefing.** At the top of the log, Chit tells the incoming shift *what to watch*: open incidents, stock problems, urgent handovers and records that keep coming up. Each item links to the note it came from. With an `ANTHROPIC_API_KEY` it's written by **Claude** (structured JSON output, cached until the notes change). Without a key, or if the AI call fails, a **rule-based briefing** is used, so the demo always works.
- 🎙️ **Dictate notes by voice.** Supervisors on the floor often have their hands full. The editor's *Dictate* button uses the browser's built-in, free speech recognition (Chrome, Edge, Safari), with English, Bahasa Melayu, 中文 and မြန်မာ. Live words appear as you speak, finished phrases are added to the note as sentences, and a new note gets its title from the first words. Unsupported browsers (e.g. Firefox) show a clear hint instead of a broken button.

**Making it useful on a real shop floor**
- Note **types**: Handover, Incident, Stock issue, SOP, General, with live counts
- **Priority** (low / normal / high) and **pin to top**
- **Server-side search** across title and content (`/` shortcut), filters and four sort orders
- **Linked-record detection**: `SO-10293`, `PO-20417`, `GRN-5521`, `SKU-PAL-4410`, `A-03-2`, `FL-07` are highlighted in notes. Clicking one shows every note that mentions it, and the sidebar lists the most mentioned records.
- Realistic **seed data** on first run, so reviewers see the app in use

**Quality**
- Validation on **both** sides: the client mirrors the server's rules for instant feedback, and the server (zod) is the source of truth. Field errors from the API are shown under the right input.
- Loading skeletons, empty states, error state with retry, toasts, optimistic pin toggle with rollback
- **Light and dark themes**: follows the operating system by default, with a toggle (system → light → dark) that is remembered. Applied before first paint, so there's no flash.
- Card previews are cut at a sentence or word boundary, never mid-word, and the briefing panel is compact and collapsible (state remembered).
- Accessible: semantic dialogs (`role="dialog"/"alertdialog"`, `aria-modal`), keyboard support, visible focus rings, `prefers-reduced-motion` respected
- Polished dark "industrial" theme with a safety-amber accent, glass panels, gradients and micro-interactions (card lift, list move/enter/leave animations, dialog pop-in, toast slide)
- **54 automated tests** (39 API + 15 frontend). The CRUD suite runs on **SQLite and on MySQL**.
- Production hardening: Helmet security headers, gzip, 100 kB body limit, JSON errors with stable codes, graceful shutdown, Docker healthcheck

| Voice dictation | Editor with live reference detection | Delete confirmation | Mobile |
|---|---|---|---|
| ![Dictation](docs/dictate.png) | ![Editor](docs/editor.png) | ![Confirm](docs/confirm.png) | ![Mobile](docs/mobile.png) |

---

## Architecture

```
chit/
├── client/                 Vue 3 + Vite + Tailwind 4
│   ├── src/api/client.js        fetch wrapper (async/await, ApiError with field details)
│   ├── src/composables/         useNotes (state + CRUD), useSpeech (voice), useToasts
│   ├── src/components/          ShiftBriefing, NoteCard, NoteEditor, ConfirmDialog, …
│   ├── src/lib/references.js    order / SKU / bin / equipment detection
│   └── test/                    Vitest + Vue Test Utils
├── server/                 Express 5 REST API
│   ├── src/app.js               routes, middleware, error handling
│   ├── src/notesRepository.js   all SQL in one place (Knex query builder)
│   ├── src/validation.js        zod schemas shared by POST / PUT / PATCH / query
│   ├── src/summary.js           shift briefing: Claude (structured output) + rule-based fallback
│   ├── src/db.js, config.js     SQLite by default, MySQL via env vars
│   └── test/                    Vitest + Supertest
├── Dockerfile              multi-stage build: one image serves the API and the built SPA
├── docker-compose.yml      app + SQLite volume
└── docker-compose.mysql.yml  same app on MySQL 8
```

In production, Express serves the built Vue app and the API from **one origin**, so there's no CORS setup and only one URL to deploy. In development, Vite proxies `/api` to Express.

### Data model

| column | type | notes |
|---|---|---|
| `id` | integer, PK | auto-increment |
| `title` | varchar(120) | required, trimmed |
| `content` | text | required, max 20,000 chars |
| `category` | varchar(20) | `general` · `handover` · `incident` · `stock` · `sop` |
| `priority` | varchar(10) | `low` · `normal` · `high` |
| `pinned` | boolean | default `false` |
| `created_at`, `updated_at` | ISO-8601 string | set by the API |

## REST API

Base path `/api`. All bodies are JSON.

| Method | Path | Description | Success |
|---|---|---|---|
| `GET` | `/notes` | List notes. Query: `q`, `category`, `priority`, `pinned`, `sort` (`updated`·`created`·`priority`·`title`), `limit` (≤500), `offset` | `200 { data, total }` |
| `GET` | `/notes/stats` | Totals per category and high-priority count | `200` |
| `GET` | `/notes/:id` | One note | `200` |
| `POST` | `/notes` | Create. Body `{ title, content, category?, priority?, pinned? }` | `201` + `Location` |
| `PUT` | `/notes/:id` | Replace a note | `200` |
| `PATCH` | `/notes/:id` | Partial update (e.g. `{ "pinned": true }`) | `200` |
| `DELETE` | `/notes/:id` | Delete | `204` |
| `GET` | `/briefing` | Shift briefing: `source` (`ai` or `rules`), `headline`, `watchItems[]` (`severity`, `title`, `detail`, `noteIds`), `basedOn`, `generatedAt` | `200` |
| `GET` | `/health` | Liveness + DB check | `200` |

Errors always look like this:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Some fields are invalid",
             "details": { "title": "Title is required" } } }
```

Codes: `VALIDATION_ERROR` / `INVALID_ID` / `INVALID_JSON` (400), `NOT_FOUND` (404), `PAYLOAD_TOO_LARGE` (413), `INTERNAL_ERROR` (500). Unknown fields such as `id` or `createdAt` are rejected, so clients can't overwrite server-owned data.

```bash
curl -X POST http://localhost:3000/api/notes -H 'Content-Type: application/json' \
  -d '{"title":"Dock 3 near miss","content":"Plate bent while loading DO-88412","category":"incident","priority":"high"}'
```

---

## Running it

**Requirements:** Node.js 20+ (or just Docker).

### Option 1: Docker (one command)

```bash
docker compose up --build
# open http://localhost:3000
```

Data is stored in the `chit-data` volume and survives restarts.

### Option 2: Local development (hot reload)

```bash
npm run install:all
npm run dev:server     # API on http://localhost:3000 (SQLite file at server/data/chit.sqlite)
npm run dev:client     # UI  on http://localhost:5173 (proxies /api to :3000)
```

### Running on MySQL instead of SQLite

The data layer uses Knex, so switching databases is configuration only:

```bash
docker compose -f docker-compose.yml -f docker-compose.mysql.yml up --build
# or, against your own MySQL:
DB_CLIENT=mysql MYSQL_HOST=… MYSQL_USER=… MYSQL_PASSWORD=… MYSQL_DATABASE=… npm start
```

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `DB_CLIENT` | `sqlite` | `sqlite` or `mysql` |
| `SQLITE_FILE` | `server/data/chit.sqlite` (`/data/chit.sqlite` in Docker) | SQLite file path |
| `DATABASE_URL` or `MYSQL_HOST/PORT/USER/PASSWORD/DATABASE` | n/a | MySQL connection |
| `SEED` | `true` | Insert sample notes when the table is empty |
| `CORS_ORIGIN` | unset | Comma-separated origins, only needed if the UI is hosted separately |
| `ANTHROPIC_API_KEY` | unset | Turns on the AI shift briefing (Claude). Without it the rule-based briefing is used |
| `CHIT_AI_MODEL` | `claude-opus-5-5` | Claude model for the briefing |

## Testing

```bash
npm test                       # API (39) + frontend (15)
npm --prefix server run test:mysql   # the API tests against a running MySQL
```

- **API tests** (Vitest + Supertest, fresh in-memory DB per test): every CRUD route, validation edge cases (empty, whitespace-only, too long, wrong types, unknown fields, bad enum), malformed JSON, 404/400 ids, search escaping of `%` `_` `!`, filters, sorting, pagination, stats, and health.
- **Briefing tests**: rule ordering, empty log, note selection, the Claude request shape (a faked client: model, JSON-schema output, unknown note ids dropped), fallback to rules when the AI fails, and caching.
- **Frontend tests** (Vitest + Vue Test Utils): reference detection, the editor component (validation blocks saving, values are trimmed, the unsaved-changes flag works), and voice dictation with a fake speech engine (interim vs final phrases, blocked microphone, unsupported browser).
- **Manual / browser checks**: create → edit → delete → undo flows, plus desktop (1440px) and mobile (390px) layouts, run in headless Chrome with zero console errors.

## Deployment

The app ships as one Docker image, so it runs on any container host. SQLite needs a **persistent disk**, so it's deployed on **Railway** with a volume. `railway.json` tells Railway to build the `Dockerfile` and health-check `/api/health`.

1. Railway → **New Project → Deploy from GitHub repo** → pick this repo.
2. Add a **volume** (⌘K → "Volume", or right-click the canvas), attach it to the service, mount path **`/data`**.
3. Service **Variables**: add `PORT=3000` so the app and the public domain use the same port.
4. Service **Settings → Networking → Generate Domain** (target port `3000`).

Railway mounts volumes as root. The container starts as root only long enough to make `/data` writable, then drops to the unprivileged `node` user (`server/src/privileges.js`).

On hosts with an ephemeral filesystem (Vercel, Heroku), set `DB_CLIENT=mysql` and point it at a managed MySQL instead.

---

## Decisions & trade-offs

- **Express instead of Spring Boot.** The brief says JavaScript is a must on the frontend and preferred on the backend, and that Express is easiest to run, so the whole codebase is one language. The structure (router → validation → repository) maps directly onto Spring's controller → DTO validation → repository layers if the team wants to port it.
- **SQLite by default, MySQL-ready.** SQLite gives zero-setup local runs. Knex plus portable SQL (ISO timestamp strings, a `!` LIKE escape character, no DB-specific functions) means the same code and the same test suite pass on MySQL 8.
- **Server-side search and filtering** keep the list correct as data grows, instead of filtering an in-memory array. Search requests are debounced (250 ms) and older ones are cancelled with `AbortController`.
- **Hard delete + Undo** instead of a trash bin. It keeps the API simple, and the confirmation dialog plus Undo covers accidental deletes.
- **No `v-html`.** Highlighted references are rendered from tokens, so user content can never inject markup.
- **Regex-based reference detection** instead of an LLM call: instant, free, deterministic and testable.
- **AI briefing with a rule-based safety net.** The AI is used where it adds the most value (reading many notes and prioritising), and constrained with a JSON schema so the UI never has to parse free text. Results are cached per exact set of notes, so reloading the page costs nothing. Note text is passed as data, the prompt forbids inventing facts, and note ids returned by the model are checked against the database.
- **Browser speech recognition** instead of a paid speech-to-text API: zero cost and no audio stored on our server. The trade-off is browser support (no Firefox), which the UI explains.

### What I'd add next
Voice commands ("new incident, high priority") · authentication and per-site workspaces · audit history per note · attachments (photos of damage) · real links into ERP records · WebSocket live updates between supervisors' screens · AI extraction of quantities and owners from dictated notes.

---

## Development Process

I built this with an AI assistant (Claude) as a pair programmer. The decisions and the verification were mine. Here are three real examples from this project.

### 1. Turning a generic notes app into a product idea

**Prompt:**
> "Here is my take-home test [requirements pasted]. I want the best full-stack website with the best idea, impressive and solving a real-world problem. https://www.sudu.ai is the company."

**AI output:** It summarised sudu.ai (AI-integrated ERP with WMS/MES for warehouses and manufacturers, an AI agent that reads and acts on operational records, a focus on replacing manual tracking). It then proposed a shift-handover / floor-log notebook with note types, priority, pinning, search, and detection of order/SKU/bin references inside the text.

**What I changed and verified:** I checked the summary against the sudu.ai site myself. I kept title + content CRUD as the core so every listed requirement is clearly met, and treated the extras as layers on top. I chose regex detection over calling an LLM API so the demo works without API keys and can be unit tested.

**Why:** Reviewers should see the requirements met first. The domain angle shows I understood the company's customers, but it must not get in the way of the basics.

### 2. AI-generated Tailwind styles that didn't compile

**Prompt:**
> "Create reusable Tailwind button and input styles (primary, ghost, danger, form field with error state) for a dark, industrial-looking UI with an amber accent."

**AI output:** A `@layer components { .btn { @apply … } .btn-primary { @apply btn … } }` block, the classic Tailwind v3 pattern.

**What I changed and verified:** The production build failed with `Cannot apply unknown utility class 'btn'`. In Tailwind **v4**, classes declared in `@layer components` can't be used inside `@apply`. I rewrote them as `@utility btn { … }`, rebuilt, and checked the result with screenshots.

**Why:** AI suggestions often reflect an older major version of a library. Running the real build, instead of trusting code that looks right, caught it immediately.

### 3. A database portability bug caught by running the tests on MySQL

**Prompt:**
> "Implement search across note title and content with LIKE, and make sure user input such as `%` and `_` is matched literally."

**AI output:** `LIKE ? ESCAPE '\'`, with user input escaped using backslashes. All 29 tests passed on SQLite.

**What I changed and verified:** I wanted the "MySQL-ready" claim to be true, not assumed, so I started MySQL 8 in Docker and ran the same suite with `DB_CLIENT=mysql`. Two search tests failed with a SQL syntax error, because in MySQL the backslash is also an escape character inside string literals, so `'\'` never closes. I switched the escape character to `!`, which behaves the same on both databases, and added a test that searches for `!`. All 29 tests now pass on both databases.

**Why:** Each database has its own quirks, and "it works on SQLite" isn't proof. Running the tests against the real target database is the only way to know the switch actually works.

**Other checks along the way:** headless-browser screenshots showed the mobile layout overflowing horizontally (a CSS grid child with a scrollable chip row needed `min-w-0`). A Docker build failed because npm tried to compile `better-sqlite3` from source, even though the package ships prebuilt binaries; `npm ci --ignore-scripts` fixed it without adding a compiler toolchain to the image.
