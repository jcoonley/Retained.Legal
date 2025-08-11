# Implementation Plan

This plan outlines how we will add authentication, gated content (Legal Education), and AI features powered by self‑hosted n8n while preserving attorney–client privilege requirements and Texas‑only constraints.

## Goals
- Deliver a secure, low‑friction sign‑in: Google OAuth first.
- Gate member‑only content (Legal Education) behind auth.
- Introduce initial AI workflow(s) via n8n with auditability and data controls.
- Keep the static site architecture; add minimal backend endpoints via n8n webhooks (optionally proxied).

## Phases (order)
1) Google OAuth sign‑in (GIS) + onboarding for TOS/Disclaimers/Texas‑only assent.
2) Gated Legal Education section for authenticated users.
3) Initial AI feature(s) through n8n workflows (draft/analyze/summarize).
4) Optional: first‑party DB login (email+password) if needed.

## Architecture Overview
- Frontend: static pages (`signin.html`, `education.html`), `js/auth.js`, `js/signin.js`.
- Backend: n8n webhooks for `/auth/google/verify`, `/user/me`, `/content/education`, `/ai/*`.
- Identity: Google Identity Services (ID token) → verify via n8n → issue short‑lived session token.
- Storage: Postgres (or MySQL) for users, assent, membership, and education content.
- Session: Dev: localStorage token; Prod: SameSite Lax httpOnly cookie via reverse proxy or edge worker.

## Data Model (minimum)
- users(id, email, name, provider, provider_id, created_at)
- user_legal(id, user_id, accepted_tos_at, accepted_disclaimers_at, texas_only_confirmed_at)
- user_membership(id, user_id, tier, since)
- education_articles(id, slug, title, body_md, category, published_at, updated_at, is_public=false)
- audit_ai_actions(id, user_id, action, input_hash, created_at, metadata_json)

## Endpoints (n8n webhooks)
- POST /auth/google/verify → { idToken } → 200 { token, user } | 400/401 on invalid
- GET /user/me → Authorization: Bearer <token> → 200 { user, legal, membership }
- GET /content/education[?category=] → 200 [{ id, title, slug, excerpt }]
- GET /content/education/:slug → 200 { id, title, body_md }
- POST /ai/draft (example) → { prompt, context } → 200 { draft }

See detailed backend flow in `docs/N8N_BACKEND.md`.

## Security & Compliance
- Verify Google ID tokens (iss, aud, exp, email_verified).
- Capture assent and Texas‑only confirmation immediately post‑OAuth.
- Token TTL short (e.g., 15 min); refresh/rotate via backend as needed.
- Enforce auth on all gated/AI endpoints. CORS locked to site origin.
- AI: no training on user content; log actions in `audit_ai_actions`.

## Acceptance Criteria
- Phase 1: OAuth
  - Google button signs in; `/auth/google/verify` upserts user and returns session.
  - Onboarding collects assent + Texas‑only; persisted in `user_legal`.
  - `/user/me` returns profile and legal flags.
- Phase 2: Education
  - `education.html` loads only when authenticated.
  - Lists and fetches articles from `/content/education`; article route works.
- Phase 3: AI
  - One working AI endpoint (e.g., `/ai/draft`), UI form submits and displays result.
  - Audit records created per AI action; retention policy defined.
- Phase 4: Password (optional)
  - Only if needed; includes reset flow + storage hardening.

## Environment Variables
- GOOGLE_OAUTH_CLIENT_ID
- JWT_SIGNING_KEY (or private key for RS256)
- DB_URL (Postgres), DB_SSL=true/false
- ALLOWED_ORIGINS (comma‑sep)
- AI_PROVIDER_API_KEY (if applicable)

## Risks & Mitigations
- Cross‑domain cookie setting → mitigate via same‑site reverse proxy or use Bearer tokens.
- Token verification complexity → start with Google tokeninfo endpoint; later move to local cert verification.
- Data leakage → strict CORS, minimal scopes, audit logging, no training of user data.

## Next Actions
- Implement Phase 1 per `docs/AUTH_GOOGLE_OAUTH.md`.
- Scaffold `education.html` and `/content/education` in n8n.
- Define initial AI workflow and UI entry point.
