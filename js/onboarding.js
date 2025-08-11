// Onboarding flow: capture legal assent and Texas-only confirmation
// Requires Auth (js/auth.js) and APP_CONFIG (js/config.js)

(function() {
  document.addEventListener('DOMContentLoaded', () => {
    if (!window.Auth) {
      console.error('Auth module not found');
      return;
    }

    if (!Auth.requireAuth()) return;

    const form = document.getElementById('onboardingForm');
    const acceptTos = document.getElementById('acceptTos');
    const acceptDisclaimers = document.getElementById('acceptDisclaimers');
    const texasOnly = document.getElementById('texasOnly');
    const continueBtn = document.getElementById('continueBtn');
    const signoutBtn = document.getElementById('signoutBtn');
    const message = document.getElementById('onboardingMessage');
    const autoDev = new URLSearchParams(window.location.search).get('auto_dev') === '1';
    const autoDevFlag = (function(){ try { return localStorage.getItem('rl_auto_dev') === '1'; } catch(_) { return false; } })();

    function updateButtonState() {
      const allChecked = acceptTos.checked && acceptDisclaimers.checked && texasOnly.checked;
      continueBtn.disabled = !allChecked;
    }

    [acceptTos, acceptDisclaimers, texasOnly].forEach(cb => cb.addEventListener('change', updateButtonState));
    updateButtonState();
    try { console.log(`[onboarding] autoDev=${autoDev} autoDevFlag=${autoDevFlag}`); } catch(_) {}

    if (signoutBtn) {
      signoutBtn.addEventListener('click', () => Auth.signOut());
    }

    // If already onboarded, skip to education
    (async () => {
      try {
        const base = Auth.getBackendBase();
        if (!base) {
          // Dev mode: use local flags
          const local = JSON.parse(localStorage.getItem('rl_legal') || 'null');
          if (local?.acceptedTos && local?.acceptedDisclaimers && local?.texasOnlyConfirmed) {
            try { console.log('[onboarding] Already onboarded (dev); redirecting to education'); } catch(_) {}
            return window.location.replace('education.html');
          }
          return;
        }
        const res = await Auth.fetchWithAuth(`${base}/user/me`);
        if (res.ok) {
          const data = await res.json();
          const legal = data?.legal || {};
          if (legal.accepted_tos_at && legal.accepted_disclaimers_at && legal.texas_only_confirmed_at) {
            try { console.log('[onboarding] Already onboarded (backend); redirecting to education'); } catch(_) {}
            window.location.replace('education.html');
          }
        }
      } catch (e) {
        // Network/other error: fall back to local flags if present
        try {
          const local = JSON.parse(localStorage.getItem('rl_legal') || 'null');
          if (local?.acceptedTos && local?.acceptedDisclaimers && local?.texasOnlyConfirmed) {
            try { console.log('[onboarding] Pre-check fallback: local flags present -> education'); } catch(_) {}
            return window.location.replace('education.html');
          }
        } catch (_) {}
      }
    })();

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (continueBtn.disabled) return;
        setMessage('Saving your confirmations...', 'info');
        setLoading(true);
        try {
          const base = Auth.getBackendBase();
          const devAuto = (autoDev || autoDevFlag);
          if (!base) {
            // Dev mode: store locally
            localStorage.setItem('rl_legal', JSON.stringify({
              acceptedTos: !!acceptTos.checked,
              acceptedDisclaimers: !!acceptDisclaimers.checked,
              texasOnlyConfirmed: !!texasOnly.checked
            }));
            setMessage('All set (dev mode)! Redirecting...', 'success');
            setTimeout(() => window.location.assign('education.html'), 600);
            return;
          }
          try {
            const res = await Auth.fetchWithAuth(`${base}/user/update_legal`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                acceptedTos: !!acceptTos.checked,
                acceptedDisclaimers: !!acceptDisclaimers.checked,
                texasOnlyConfirmed: !!texasOnly.checked
              })
            });
            if (!res.ok) {
              const text = await res.text();
              throw new Error(text || 'Failed to save onboarding');
            }
            setMessage('All set! Redirecting...', 'success');
            setTimeout(() => window.location.assign('education.html'), 600);
          } catch (err) {
            if (devAuto) {
              // Fallback to local dev flags when backend is unavailable during auto-dev
              try {
                localStorage.setItem('rl_legal', JSON.stringify({
                  acceptedTos: !!acceptTos.checked,
                  acceptedDisclaimers: !!acceptDisclaimers.checked,
                  texasOnlyConfirmed: !!texasOnly.checked
                }));
              } catch(_) {}
              setMessage('All set (dev fallback)! Redirecting...', 'success');
              setTimeout(() => window.location.assign('education.html'), 600);
            } else {
              throw err;
            }
          }
        } catch (err) {
          console.error(err);
          setMessage(err.message || 'Something went wrong. Please try again.', 'error');
        } finally {
          setLoading(false);
        }
      });
    }

    // Auto-complete onboarding in dev mode when flagged
    if ((autoDev || autoDevFlag) && form && acceptTos && acceptDisclaimers && texasOnly) {
      try {
        acceptTos.checked = true;
        acceptDisclaimers.checked = true;
        texasOnly.checked = true;
        updateButtonState();
        setTimeout(() => {
          try { console.log('[onboarding] Auto-dev: auto-check and submit'); } catch(_) {}
          if (typeof form.requestSubmit === 'function') {
            form.requestSubmit();
          } else {
            form.dispatchEvent(new Event('submit', { cancelable: true }));
          }
        }, 150);
      } catch(_) {}
    }

    function setLoading(loading) {
      if (loading) {
        continueBtn.disabled = true;
        continueBtn.querySelector('span').textContent = 'Please wait...';
      } else {
        updateButtonState();
        continueBtn.querySelector('span').textContent = 'Continue';
      }
    }

    function setMessage(text, type) {
      if (!message) return;
      message.style.display = 'block';
      message.className = `notification notification--${type}`;
      message.textContent = text;
    }
  });
})();
