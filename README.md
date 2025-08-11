# Retained.Legal Website

A static website for Retained.Legal with privileged, attorney‑client aligned messaging and a roadmap toward authenticated experiences and AI features backed by self‑hosted n8n workflows.

## Status (2025‑08‑10)
- Design consistency improvements shipped across pages.
- Unified Docs page structure and navigation.
- Homepage features now 4 cards for symmetry.
- Cache‑busting and favicon standardization complete.

## Next Major Features (Order of Execution)
1. Google OAuth sign‑in (GIS) with post‑OAuth onboarding for TOS/Disclaimers/Texas‑only assent.
2. Gated "Legal Education" section for authenticated users.
3. Initial AI feature(s) via self‑hosted n8n workflows.
4. Optional: first‑party (database) email+password login if required by business.

See the detailed plan and documentation:
- docs/IMPLEMENTATION_PLAN.md
- docs/AUTH_GOOGLE_OAUTH.md
- docs/N8N_BACKEND.md
- docs/LEGAL_EDUCATION.md
- docs/ONBOARDING.md
- docs/ENVIRONMENT.md
- docs/SECURITY_PRIVACY.md
- docs/DB_SCHEMA.sql

## Project Structure (selected)
- `index.html`, marketing content and features grid
- `docs.html` + `js/docs.js`, dynamic Docs sections using inline templates
- `benefits.html`, tier comparison
- `terms.html`, `privacy.html`, `disclaimers.html`, `accessibility.html`
- `signin.html`, Google Identity Services (GIS) integrated sign‑in
- `onboarding.html` + `js/onboarding.js`, post‑OAuth legal assent (TOS, Disclaimers, Texas‑only)
- `education.html` + `js/education.js`, gated Legal Education (Markdown via Marked + DOMPurify)
- `css/`, stylesheets including splash‑improvements.css and features‑fix.css
- `js/auth.js`, auth utilities (session, GIS init, fetchWithAuth)
- `js/config.example.js` (copy to `js/config.js`) to set `APP_CONFIG`
- `js/signin.js` (GIS init + form UX)

## Development
This is a static site. You can serve locally with any static file server (e.g. VS Code Live Server, Python `http.server`, etc.).

### Dev Mode (no backend required)
- Copy `js/config.example.js` to `js/config.js` and leave values empty.
- Open `signin.html`. If `GOOGLE_OAUTH_CLIENT_ID` is empty, a "Dev Sign‑In" button appears.
- Click Dev Sign‑In, complete `onboarding.html` (flags stored in `localStorage`), then browse `education.html` (mock content).
- Use "Sign Out" (in header) to clear session and dev flags.

### Local server
- From project root:
  - `python -m http.server 5500`
  - Visit `http://127.0.0.1:5500/`

## Backend Modes
- __API_BASE (recommended)__: point `APP_CONFIG.API_BASE` to a minimal backend you control. It verifies Google ID tokens, issues JWTs, reads/writes the DB, and emits minimal events (no PII) to trigger n8n. This keeps PII off webhooks.
- __N8N_BASE (direct)__: point `APP_CONFIG.N8N_BASE` to n8n webhooks if you prefer direct integration. Frontend sends JSON to n8n.

If both are set, the frontend prefers `API_BASE`.

## Local Backend Quickstart (API_BASE)
1) `js/config.js`: ensure `API_BASE` is `http://127.0.0.1:8787` (default in repo). Leave `N8N_BASE` empty.
2) Backend setup:
   - In `backend/`: run `npm install`
   - Copy `backend/.env.example` to `backend/.env` (edit as needed). Defaults allow dev sign-in via `ALLOW_DEV_GOOGLE=1`.
   - Start server: `npm run dev` (listens on 127.0.0.1:8787)
3) Static site:
   - From project root: `python -m http.server 5500`
   - Visit `http://127.0.0.1:5500/signin.html`
4) Click "Dev Sign-In (backend)". The backend issues a JWT and redirects you to onboarding/education.

## Roadmap Snapshot
- Auth: Google OAuth first (minimize credential risk and accelerate delivery)
- Gated content: Legal Education available only to logged‑in users
- AI: n8n self‑hosted workflows for draft/analyze/summarize actions
- Compliance: capture assent and Texas‑only confirmation at onboarding

For implementation details and acceptance criteria, see docs/IMPLEMENTATION_PLAN.md.

## Developer Quickstart
- Configure environment: see `docs/ENVIRONMENT.md`.
- Set up Google OAuth: follow `docs/AUTH_GOOGLE_OAUTH.md`.
- Prepare backend webhooks and DB: see `docs/N8N_BACKEND.md` and `docs/DB_SCHEMA.sql`.
- Implement onboarding flow: see `docs/ONBOARDING.md`.
- Begin with Phase 1 (Google OAuth), then Phase 2 (Legal Education), then Phase 3 (AI via n8n).
