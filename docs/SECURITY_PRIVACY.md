# Security & Privacy Guidelines

This document outlines how to protect user data, maintain attorney–client privilege, and operate AI features responsibly.

## Principles
- Privileged from first interaction: content created in the workspace is protected and must not be used to train general models.
- Minimize data: collect the least PII necessary; avoid storing raw prompts where possible.
- Short-lived sessions: favor short TTL tokens and rotate regularly.

## Sessions
- Dev: Bearer token in localStorage is acceptable for speed.
- Prod: Prefer httpOnly, SameSite=Lax cookies issued by a proxy in front of n8n.
- Token TTL: ~15 minutes; consider refresh endpoints if needed.

## CORS & Headers
- Restrict `ALLOWED_ORIGINS` to site domains only.
- Handle preflight (OPTIONS) cleanly; reject unknown origins.
- Consider adding CSP headers at the hosting layer to limit script sources (e.g., self, `accounts.google.com`).

## Logging & Auditing
- Do not log raw prompts or outputs; store hashes and minimal metadata.
- Store AI actions in `audit_ai_actions` with timestamps and basic context.
- Redact PII in standard request logs.

## Data Retention
- No training on user data.
- Define retention windows for AI action metadata.
- Provide a path for account deletion and data export on request.

## Texas‑Only Enforcement
- Capture confirmation during onboarding and persist timestamps.
- Block access to gated content and AI if Texas flag is missing.

## AI Providers
- Prefer providers offering data‑control guarantees (no training, enterprise commitments).
- If using external APIs, pass only the minimum required context.

## Threat Mitigations
- Token theft: use httpOnly cookies in production; implement short TTLs.
- XSS: sanitize any markdown rendered for education content.
- Replay: include `iat`/`exp` in tokens; reject expired tokens.
- Brute force: rate‑limit auth and AI endpoints.

## Incident Response
- Maintain a contact address and basic runbook: revoke keys, rotate tokens, disable endpoints.

## Compliance Notes
- Disclose data handling in `privacy.html` and disclaimers.
- Ensure onboarding forces assent and disallows access until captured.
