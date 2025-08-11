// Copy this file to js/config.js and fill in your environment-specific values.
// Do NOT commit secrets in source control.

window.APP_CONFIG = {
  GOOGLE_OAUTH_CLIENT_ID: "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
  N8N_BASE: "https://your-n8n.example.com/webhook",
  // Optional: If you run a minimal backend API, set API_BASE and leave N8N_BASE empty.
  // The frontend will prefer API_BASE when present.
  API_BASE: "https://api.yourdomain.example.com"
};
