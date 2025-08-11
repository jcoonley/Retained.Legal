# Event-Driven Integration (Outbox Pattern)

Goal: keep PII and sensitive content out of n8n webhooks. A minimal backend (API_BASE) owns all data writes/reads and issues JWTs. n8n is notified via non-sensitive events and fetches only what it needs through controlled channels.

## Components
- Minimal Backend (API_BASE)
  - Verifies Google ID tokens
  - Issues JWTs and enforces authZ
  - Writes domain data to DB
  - Emits non-PII events to `integration_outbox` in the same transaction as the write
  - Exposes a small Events API for n8n: list/ack/get sanitized payload
- Database
  - Application tables (users, user_legal, education_articles, …)
  - `integration_outbox` table (see DB_SCHEMA.sql)
  - Optional restricted views for n8n (read-only, PII-redacted)
- n8n
  - Scheduled/poll workflow pulls pending events
  - Option A: call API_BASE to fetch a sanitized payload for the event
  - Option B: query DB with a read-only service account limited to specific views

## Event Model
```json
{
  "id": "uuid",
  "topic": "user.onboarded" | "education.article.updated" | "ai.request.created",
  "entity_type": "user" | "article" | "ai_request",
  "entity_id": "uuid-or-slug",
  "payload_public": { "subset": "non-PII metadata" },
  "created_at": "2025-08-11T03:00:00Z"
}
```
- Never include PII in `payload_public`.
- n8n uses `entity_type`/`entity_id` to fetch necessary fields via API_BASE or read-only DB view.

## API for n8n
- `GET /events/outbox?limit=100` → list of pending events (minimal, no PII)
- `GET /events/outbox/:id` → sanitized payload (optional)
- `POST /events/outbox/:id/ack` → mark delivered
- Optional webhook nudge: backend sends `POST /n8n/events/nudge { id }` with a shared secret header; n8n then pulls the event.

## Security
- n8n authenticates to API_BASE with an internal service token (IP allowlist + mTLS optional)
- If DB access is used, provision a dedicated read-only role limited to specific views
- Strict schema for `payload_public`; audit log all event deliveries

## Example Topics
- `user.onboarded` (after `user_legal` has all 3 flags)
- `education.article.updated` (content publishing pipeline)
- `ai.request.created` (user asked the system to draft/analyze)
- `intake.session.created` (new intake session started)
- `intake.step_saved` (a step was saved)
- `intake.completed` (wizard completed)

## Flow: User completes onboarding
1. Frontend calls `POST /user/update_legal` on API_BASE
2. Transaction writes `user_legal` and inserts an `integration_outbox` row with `topic = user.onboarded`
3. n8n poller reads event, optionally fetches sanitized user info via `GET /events/outbox/:id` or a DB view, then triggers downstream systems (e.g., welcome email, CRM sync)
4. n8n acknowledges with `POST /events/outbox/:id/ack`

## Flow: Intake wizard
1. Frontend calls `POST /intake/session` to create or resume an active session
2. As the user progresses, frontend calls `POST /intake/session/:id/step` with `step` and `data`
3. On each save, backend emits `intake.step_saved` (non-PII)
4. When finished, frontend calls `POST /intake/session/:id/finalize`; backend emits `intake.completed`
5. n8n poller consumes these events, fetches any needed details via allowed APIs, and acknowledges

## Why Outbox
- Atomic writes with event emission (no missed events)
- No PII in the event bus
- Controlled exposure of data to automations
- Easy retries and observability

See also: `docs/N8N_BACKEND.md` for workflow differences between direct webhooks vs API_BASE + Outbox.
