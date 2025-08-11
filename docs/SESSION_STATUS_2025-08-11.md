# Retained.Legal — Session Status (2025-08-11)

This document captures the exact state needed to resume work seamlessly after a fresh session.

- Created: 2025-08-11 18:11:02 -05:00 (local)
- Repo: `https://github.com/jcoonley/Retained.Legal.git`
- Branch: `main`

## System Status

- Node: v22.14.0
- npm: 10.9.2
- OS: Windows (PowerShell environment)

## Git Status

- Remote: `origin  https://github.com/jcoonley/Retained.Legal.git (fetch/push)`
- Current branch: `main`
- Last upstream commit: `64e7d6c feat(intake): add intake wizard backend endpoints and intake.* events; ...`
- Working copy (tracked, modified):
  - `backend/server.js`
  - `css/docs.css`
  - `education.html`
  - `js/education.js`
  - `js/matter-intake.js`
  - Additional tracked files show as modified by `git diff --name-only`: `js/onboarding.js`, `js/signin.js`, `matter-intake.html`, `onboarding.html`, `signin.html`.
- Untracked (not staged):
  - `Retained.Legal Self-Help Guides/` (local source of Markdown guides; not committed by default)
- .gitignore: present and excludes `.env`, `backend/.env`, `*.env`, logs, OS artifacts.

## Backend Setup

- Location: `backend/server.js`
- Start: `node server.js` (port defaults to 8787)
- Health check: `GET http://127.0.0.1:8787/healthz` → 200 (OK)
- Auth: JWT-based. `POST /auth/google/verify` issues token upon Google verification or dev mode.
- Environment (`backend/.env` exists; `.env.example` provided):
  - `PORT=8787`
  - `JWT_SECRET=<set in env>` (dev default present in code; change for prod)
  - `GOOGLE_CLIENT_ID=<optional>`
  - `ALLOW_DEV_GOOGLE=1` (enables dev sign-in using idToken `dev`)
  - `N8N_SERVICE_TOKEN=dev-internal-token` (example value)
  - `CORS_ORIGINS=http://127.0.0.1:5500,http://localhost:5500` (default)

### Key Endpoints

- Auth
  - `POST /auth/google/verify` → `{ token, user, needsOnboarding }`
  - `GET /user/me` (Bearer)
  - `POST /user/update_legal` (Bearer) → sets `accepted_tos`, `accepted_disclaimers`, `texas_only`

- Intake Wizard (in-memory)
  - `POST /intake/session` (Bearer) → create/resume
  - `GET /intake/session` (Bearer)
  - `GET /intake/session/:id` (Bearer)
  - `POST /intake/session/:id/step` (Bearer)
  - `POST /intake/session/:id/finalize` (Bearer)

- Events Outbox (internal, service token)
  - `GET /events/outbox` (header: `x-internal-token`)
  - `GET /events/outbox/:id` (internal)
  - `POST /events/outbox/:id/ack` (internal)

- Legal Education
  - `GET /content/education` (Bearer) → list topics [{ slug, title, category }]
  - `GET /content/education/:slug` (Bearer) → article { slug, title, body_md }

### Content Sources

- Built-in topics in `server.js` (pinned):
  - `getting-started`, `texas-disclosures`
- Guides loaded from filesystem (if present):
  - Directory: `Retained.Legal Self-Help Guides/`
  - Optional manifest for ordering: `Retained.Legal Self-Help Guides/manifest.json`
  - Filenames infer titles; `#` heading in Markdown also used to derive title.

### Persistence

- Current backend uses in-memory Maps for users, legal flags, intake sessions, and events outbox.
- Database migration planned; see `docs/DB_SCHEMA.sql` for proposed tables and hashed email view.

## Frontend Setup

- Static server observed at `http://127.0.0.1:5500` (education.html returns 200). Any simple static file server works.
- Config: `js/config.js`
  - `window.APP_CONFIG.API_BASE = "http://127.0.0.1:8787"`
  - `GOOGLE_OAUTH_CLIENT_ID` empty in dev; dev sign-in fallback supported.

### Auth/Dev Sign-In

- Sign-in page: `signin.html`
- Dev paths:
  - If `GOOGLE_OAUTH_CLIENT_ID` is missing and `ALLOW_DEV_GOOGLE=1` in backend, clicking Dev Sign-In or visiting `signin.html?auto_dev=1` will:
    - Call backend `POST /auth/google/verify` with `idToken="dev"`
    - Save session token and redirect to onboarding → education
  - If backend unavailable, a front-end-only dev session is created for testing; education page still works with mock/fallback.

### Legal Education UI

- Sidebar built by `js/education.js` `buildTopics()`:
  - Pinned topics at top: `Getting Started`, `Texas-Specific Disclosures`
  - Groups conditionally rendered only if they contain items: `Overview`, `Practice Guides`, `Resources`
  - Single click listener attached once (flag `_rlClickAttached`) to avoid duplicate handlers when the list is rebuilt
- CSS/ARIA: `css/docs.css` styles docs layout and sidebar; ARIA roles present on sidebar and links.

## Documentation Inventory (`/docs`)

- `ARCHITECTURE_EVENTS.md`
- `AUTH_GOOGLE_OAUTH.md`
- `DB_SCHEMA.sql`
- `ENVIRONMENT.md`
- `IMPLEMENTATION_PLAN.md`
- `LEGAL_EDUCATION.md`
- `N8N_BACKEND.md`
- `N8N_EVENT_POLLER.md`
- `ONBOARDING.md`
- `SECURITY_PRIVACY.md`

## How to Resume

1) Backend
- Ensure `backend/.env` exists (see `.env.example`) and `ALLOW_DEV_GOOGLE=1` for dev.
- From `backend/`: run `node server.js`. Expected log: `listening on http://127.0.0.1:8787`.
- Verify health: `GET /healthz` → 200.

2) Frontend
- Serve repository root statically at `http://127.0.0.1:5500` (e.g., VS Code Live Server or any static server).
- Visit `signin.html?auto_dev=1` to auto dev sign-in; complete onboarding; you will be redirected to `education.html`.

3) Legal Education
- Sidebar should show pinned + Overview + Practice Guides; Resources appears only if present.
- Click topics to navigate; no duplicate navigation should occur.

## Known Behaviors / Notes

- `GET /content/education` and `GET /content/education/:slug` require Authorization header; direct browser calls without a token return 401.
- Guides directory is local-only and not committed; backend loads `.md` files if the directory exists.
- All data (users, sessions, outbox) are in-memory for now; restarting backend resets state.

## Next Steps

- Accessibility polish:
  - Add `aria-current="page"` to active sidebar link.
  - Consider semantic headings (e.g., `h4[role=heading][aria-level=4]`) for group titles.
- Education features:
  - Add client-side search within/ across articles with minimal index.
  - Expand guide manifest and ordering rules; ensure deterministic order.
- Intake wizard:
  - Add persistence layer (DB) and migrate in-memory Maps.
  - Extend e2e tests for resume/finalize flows.
- Events / n8n integration:
  - Set `N8N_SERVICE_TOKEN` and run poller per `docs/N8N_EVENT_POLLER.md`.
- Security:
  - Replace dev JWT secret in production; rotate tokens as needed.

## Quick Command Cheatsheet

- Start backend: `node backend/server.js`
- Health: `Invoke-WebRequest http://127.0.0.1:8787/healthz`
- Serve frontend: static server at repo root → `http://127.0.0.1:5500`
- Dev sign-in: visit `signin.html?auto_dev=1`
