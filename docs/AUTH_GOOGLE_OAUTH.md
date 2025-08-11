# Google OAuth Integration (GIS)

This document explains the Google Identity Services (GIS) integration for sign‑in on a static site, verified by n8n.

## Why GIS (ID token)
- Works for static frontends without server‑side auth code flow.
- Yields an ID token (JWT) that our backend can verify and exchange for a session.

## Google Cloud Setup
1. Create a project in Google Cloud Console.
2. Configure OAuth consent screen (External), add authorized domains (your site domain).
3. Create OAuth 2.0 Client ID → Application type: Web application.
4. Add Authorized JavaScript origins: https://your‑site.example
5. Save the Client ID (this is `GOOGLE_OAUTH_CLIENT_ID`).

## Frontend Integration
Add the GIS script to pages that offer Google sign‑in (e.g., `signin.html`):

```html
<script src="https://accounts.google.com/gsi/client" async defer></script>
```

Initialize and handle credential responses in `js/signin.js`:

```js
window.google?.accounts.id.initialize({
  client_id: GOOGLE_OAUTH_CLIENT_ID,
  callback: async ({ credential }) => {
    // Send to backend for verification/exchange
    const res = await fetch(N8N_BASE + "/auth/google/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: credential })
    });
    if (!res.ok) return showError(await res.text());
    const { token, user, needsOnboarding } = await res.json();
    saveSession(token, user);
    if (needsOnboarding) return location.assign("onboarding.html");
    location.assign("education.html");
  }
});
```

You can either:
- Render an official Google button:

```js
google.accounts.id.renderButton(
  document.getElementById("googleButton"),
  { theme: "outline", size: "large", type: "standard", shape: "pill" }
);
```

- Or keep your custom button and call `google.accounts.id.prompt()` to trigger One Tap, while still processing `credential` in the callback above.

## Backend Verification (n8n)
- Verify ID token via Google Tokeninfo endpoint initially:
  - GET `https://oauth2.googleapis.com/tokeninfo?id_token=...`
  - Check: `aud` matches your Client ID, `iss` is accounts.google.com or https://accounts.google.com, `exp` not expired, `email_verified` truthy.
- On success, upsert user, issue your own short‑lived JWT (or set cookie via proxy).
- Include flags in profile: assent statuses and membership.

## Session
- Dev: store JWT in memory/localStorage.
- Prod: Prefer httpOnly, SameSite=Lax cookie set by a reverse proxy/edge function in front of n8n.

## Onboarding (Post‑OAuth)
- If user missing `accepted_tos_at`, `accepted_disclaimers_at`, or `texas_only_confirmed_at`, route to `onboarding.html` to capture and persist via `/user/update_legal`.

## Security Notes
- Lock CORS to site origin.
- Short token TTL (e.g., 15 min). Optionally issue refresh.
- Rate‑limit `/auth/*` endpoints.
- Log auth events minimally (no sensitive payloads).
