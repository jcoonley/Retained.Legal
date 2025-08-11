# n8n Backend Integration

This document specifies the n8n webhook endpoints, verification logic, data flow, and minimal DB schema needed for auth, gated content, and AI actions.

## Webhook Endpoints

### POST /auth/google/verify
Input:
```json
{ "idToken": "<google_id_token>" }
```
Flow:
- Verify ID token (tokeninfo).
- Upsert user by email (provider = "google", provider_id = `sub`).
- Read user_legal; set `needsOnboarding` if assent/Texas flags are missing.
- Generate JWT (e.g., HS256 with JWT_SIGNING_KEY, 15m TTL).
Output 200:
```json
{ "token": "<jwt>", "user": {"email": "...", "name": "..."}, "needsOnboarding": true }
```

### GET /user/me
- Require `Authorization: Bearer <jwt>`.
- Verify JWT, fetch user, user_legal, membership.
- Return consolidated profile.

### GET /content/education
Query: `?category=...` (optional)
- Require auth.
- Return list of articles (id, title, slug, excerpt, category, updated_at).

### GET /content/education/:slug
- Require auth.
- Return article body and metadata.

### POST /ai/draft (example)
Input:
```json
{ "prompt": "Summarize...", "context": {"matterId": "..."} }
```
- Require auth; check membership tier.
- Call AI provider node; apply retention policy; log audit record.
Output 200:
```json
{ "draft": "..." }
```

## n8n Workflow Design
- Nodes: Webhook → Function (validate) → HTTP Request (tokeninfo) → IF (valid) → DB (User upsert) → Function (JWT sign) → Respond.
- Use Environment Variables: `GOOGLE_OAUTH_CLIENT_ID`, `JWT_SIGNING_KEY`, `DB_URL`, `ALLOWED_ORIGINS`, `AI_PROVIDER_API_KEY`.
- CORS: Preflight for GET/POST; verify Origin against `ALLOWED_ORIGINS`.
- JWT Claims: `sub` (user id), `email`, `tier`, `legal_flags`, `iat`, `exp`.

## Database (Postgres suggested)
Tables:
- users(id uuid pk, email text unique, name text, provider text, provider_id text, created_at timestamptz default now())
- user_legal(id uuid pk, user_id uuid fk, accepted_tos_at timestamptz, accepted_disclaimers_at timestamptz, texas_only_confirmed_at timestamptz)
- user_membership(id uuid pk, user_id uuid fk, tier text, since timestamptz)
- education_articles(id uuid pk, slug text unique, title text, body_md text, category text, published_at timestamptz, updated_at timestamptz, is_public boolean default false)
- audit_ai_actions(id uuid pk, user_id uuid fk, action text, input_hash text, created_at timestamptz default now(), metadata_json jsonb)

## Security
- Validate `iss` (accounts.google.com / https://accounts.google.com), `aud`, `exp`, `email_verified`.
- Short TTL JWT; refresh endpoint optional.
- Strict CORS; respond with 403 if Origin not allowed.
- Do not store raw prompts in logs; store hashes and metadata.
- No training on user content; document retention.

## Error Handling
- 400: malformed input
- 401: invalid/expired token
- 403: origin not allowed / missing assent
- 429: rate limit
- 500: unexpected error

## Operations
- Health checks endpoint (simple GET /health).
- Observability: minimal request logs; redact PII.
- Backups for DB (daily snapshot).
