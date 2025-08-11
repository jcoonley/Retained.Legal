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

    function updateButtonState() {
      const allChecked = acceptTos.checked && acceptDisclaimers.checked && texasOnly.checked;
      continueBtn.disabled = !allChecked;
    }

    [acceptTos, acceptDisclaimers, texasOnly].forEach(cb => cb.addEventListener('change', updateButtonState));
    updateButtonState();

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
            return window.location.replace('education.html');
          }
          return;
        }
        const res = await Auth.fetchWithAuth(`${base}/user/me`);
        if (res.ok) {
          const data = await res.json();
          const legal = data?.legal || {};
          if (legal.accepted_tos_at && legal.accepted_disclaimers_at && legal.texas_only_confirmed_at) {
            window.location.replace('education.html');
          }
        }
      } catch (e) {
        // ignore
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
          console.error(err);
          setMessage(err.message || 'Something went wrong. Please try again.', 'error');
        } finally {
          setLoading(false);
        }
      });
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
