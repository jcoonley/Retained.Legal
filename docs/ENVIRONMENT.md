# Environment & Configuration

Central reference for environment variables and configuration used by the static site and n8n backend.

## Frontend (static site)
- GOOGLE_OAUTH_CLIENT_ID: Your Google OAuth web client ID.
- N8N_BASE: Base URL for your n8n instance (e.g., https://n8n.example.com/webhook).

Usage:
- Expose these via inline script tags in dev or a small config file fetched at runtime. Do not commit secrets.

## Backend (n8n)
- GOOGLE_OAUTH_CLIENT_ID
- JWT_SIGNING_KEY (or private key if using RS256)
- DB_URL (e.g., postgres://user:pass@host:5432/db)
- DB_SSL=true|false
- ALLOWED_ORIGINS (comma-separated, e.g., https://retained.legal,https://www.retained.legal)
- AI_PROVIDER_API_KEY (if using external AI API)

## CORS
- Only allow your site origins.
- Handle preflight (OPTIONS) for GET/POST.

## Cookies vs Bearer Tokens
- Dev: Bearer tokens in localStorage are acceptable for speed.
- Prod: Prefer httpOnly SameSite=Lax cookie set by a proxy in front of n8n. Keep token TTL short.

## Secrets Management
- Keep secrets out of the repo; use the platform’s secret storage.
- Rotate keys periodically.
