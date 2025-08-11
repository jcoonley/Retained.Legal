# Retained.Legal – n8n Event Poller Setup

This guide connects n8n to the backend outbox endpoints to consume minimal-PII events.

## Prereqs
- Backend running at `http://127.0.0.1:8787`
- `.env` contains `N8N_SERVICE_TOKEN` (same value configured as an environment variable in n8n)

## Endpoints
- GET `/events/outbox?limit=100` — returns pending events, marks delivered_at
- GET `/events/outbox/:id` — fetch specific event payload
- POST `/events/outbox/:id/ack` — acknowledge after handling
- Header required: `x-internal-token: ${N8N_SERVICE_TOKEN}`

## Minimal Workflow (step-by-step)
1. Cron node
   - Every minute (or desired cadence)
2. HTTP Request node: "Get Outbox"
   - Method: GET
   - URL: `http://127.0.0.1:8787/events/outbox?limit=50`
   - Authentication: None
   - Headers:
     - Name: `x-internal-token`
     - Value (Expression): `{{$env.N8N_SERVICE_TOKEN}}`
   - Response: JSON
   - Options → Split Into Items: true (so each event becomes one item)
3. Switch node: "By Topic"
   - Property: `={{$json["topic"]}}`
   - Cases:
     - `user.onboarded`
     - `intake.session.created`
     - `intake.step_saved`
     - `intake.completed`
     - (add more as needed)
4. (Optional handlers per topic)
   - For `user.onboarded`, add desired actions (e.g., send email, create Airtable row, etc.)
   - For `intake.*`, you may:
     - Record session lifecycle (Airtable/DB)
     - Fetch allowed details via API_BASE if needed (avoid PII)
     - Trigger downstream doc generation/embedding flows
5. HTTP Request node: "Ack Event"
   - Method: POST
   - URL (Expression): `={{ 'http://127.0.0.1:8787/events/outbox/' + $json["id"] + '/ack' }}`
   - Headers:
     - Name: `x-internal-token`
     - Value (Expression): `{{$env.N8N_SERVICE_TOKEN}}`

Connect the nodes in order: Cron → Get Outbox → By Topic → (handlers) → Ack Event.

## Local test (curl)
- Sign in (dev):
  ```bash
  curl -s -X POST -H "Content-Type: application/json" \
    -d '{"idToken":"dev:test-poller@example.com:Test Poller"}' \
    http://127.0.0.1:8787/auth/google/verify
  ```
  Copy the `token` value from the response.
- Complete onboarding (emits `user.onboarded` once):
  ```bash
  curl -s -X POST -H "Content-Type: application/json" \
    -H "Authorization: Bearer YOUR_TOKEN" \
    -d '{"acceptedTos":true,"acceptedDisclaimers":true,"texasOnlyConfirmed":true}' \
    http://127.0.0.1:8787/user/update_legal
  ```
- List outbox events:
  ```bash
  curl -s -H "x-internal-token: $N8N_SERVICE_TOKEN" \
    http://127.0.0.1:8787/events/outbox | jq .
  ```
- Ack first event (replace EVENT_ID):
  ```bash
  curl -s -X POST -H "x-internal-token: $N8N_SERVICE_TOKEN" \
    http://127.0.0.1:8787/events/outbox/EVENT_ID/ack
  ```

## Notes
- Events are in-memory for now (cleared on server restart). See `docs/DB_SCHEMA.sql` for persistent `integration_outbox` table.
- Event payloads exclude PII; use public IDs/hashes to fetch any needed details via controlled APIs.
- Adjust CORS and service token for your deployment environment.
