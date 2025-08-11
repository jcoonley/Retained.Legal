/*
 * Auth utilities for Retained.Legal
 * Manages config, session storage, auth-required redirects, and Google ID token exchange with n8n.
 * Production note: prefer httpOnly cookies via reverse proxy; this module uses localStorage for dev speed.
 */
(function () {
  const APP = (window.APP_CONFIG || {});

  function getConfig() {
    if (!window.APP_CONFIG) {
      console.warn("APP_CONFIG not found. Create js/config.js (see js/config.example.js). Using defaults if any.");
    }
    return {
      GOOGLE_OAUTH_CLIENT_ID: APP.GOOGLE_OAUTH_CLIENT_ID || "",
      N8N_BASE: (APP.N8N_BASE || ""),
      API_BASE: (APP.API_BASE || "")
    };
  }

  function getBackendBase() {
    const { API_BASE, N8N_BASE } = getConfig();
    return API_BASE || N8N_BASE || "";
  }

  function saveSession(token, user) {
    try {
      localStorage.setItem("rl_token", token);
      localStorage.setItem("rl_user", JSON.stringify(user || {}));
    } catch (e) {
      console.error("Failed to save session", e);
    }
  }

  function getToken() {
    return localStorage.getItem("rl_token");
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem("rl_user") || "null");
    } catch (_) {
      return null;
    }
  }

  function clearSession() {
    localStorage.removeItem("rl_token");
    localStorage.removeItem("rl_user");
    // Dev-mode legal flags
    localStorage.removeItem("rl_legal");
  }

  function isAuthenticated() {
    return !!getToken();
  }

  async function fetchWithAuth(url, options = {}) {
    const token = getToken();
    const headers = new Headers(options.headers || {});
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(url, { ...options, headers });
    if ((res.status === 401 || res.status === 403) && options.redirectOnAuthFail !== false) {
      try { clearSession(); } catch (_) {}
      try { window.google?.accounts?.id?.disableAutoSelect?.(); } catch (_) {}
      try { window.location.replace("signin.html"); } catch (_) {}
    }
    return res;
  }

  function requireAuth({ redirectTo = "signin.html" } = {}) {
    if (!isAuthenticated()) {
      window.location.replace(redirectTo);
      return false;
    }
    return true;
  }

  function redirectIfAuthenticated(path = "education.html") {
    if (isAuthenticated()) {
      window.location.replace(path);
    }
  }

  async function handleGoogleCredential(idToken) {
    const base = getBackendBase();
    if (!base) {
      console.error("Backend base is not configured. Set APP_CONFIG.API_BASE or APP_CONFIG.N8N_BASE.");
      return;
    }
    const res = await fetch(`${base}/auth/google/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken })
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || "Failed to verify Google ID token");
    }
    const { token, user, needsOnboarding } = await res.json();
    saveSession(token, user);
    if (needsOnboarding) {
      window.location.assign("onboarding.html");
    } else {
      window.location.assign("education.html");
    }
  }

  function initGoogle({ buttonId }) {
    const { GOOGLE_OAUTH_CLIENT_ID } = getConfig();
    if (!window.google) {
      console.warn("Google Identity Services script not loaded");
      return;
    }
    if (!GOOGLE_OAUTH_CLIENT_ID) {
      console.warn("GOOGLE_OAUTH_CLIENT_ID is not configured");
      return;
    }

    window.google.accounts.id.initialize({
      client_id: GOOGLE_OAUTH_CLIENT_ID,
      callback: ({ credential }) => {
        handleGoogleCredential(credential).catch(err => {
          console.error(err);
          alert("Sign-in failed. Please try again.");
        });
      }
    });

    if (buttonId) {
      const el = document.getElementById(buttonId);
      if (el) {
        window.google.accounts.id.renderButton(el, {
          theme: "outline",
          size: "large",
          type: "standard",
          shape: "pill"
        });
      }
    }

    // Optionally show One Tap
    try { window.google.accounts.id.prompt(); } catch (_) {}
  }

  function signOut() {
    clearSession();
    try { window.google?.accounts?.id?.disableAutoSelect?.(); } catch (_) {}
    window.location.assign("signin.html");
  }

  window.Auth = {
    getConfig,
    getBackendBase,
    saveSession,
    getToken,
    getUser,
    clearSession,
    isAuthenticated,
    fetchWithAuth,
    requireAuth,
    redirectIfAuthenticated,
    initGoogle,
    handleGoogleCredential,
    signOut
  };
})();
