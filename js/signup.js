// Signup page interactivity and end-user assent gating (Texas-only)
(function() {
  function qs(sel, root=document) { return root.querySelector(sel); }
  function qsa(sel, root=document) { return Array.from(root.querySelectorAll(sel)); }

  function getParam(name) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name);
  }

  function setTierFromParam() {
    const tier = (getParam('tier') || 'professional').toLowerCase();
    const radios = qsa('input[name="tier"]');
    const match = radios.find(r => r.value.toLowerCase() === tier);
    (match || radios.find(r => r.value === 'professional') || radios[0])?.click();
  }

  function validateEmail(input) {
    return input.validity.valid; // built-in validation
  }

  function validatePassword(pw) {
    if (!pw) return false;
    return pw.length >= 8; // simple rule; can be extended
  }

  function updateErrors() {
    const email = qs('#email');
    const password = qs('#password');
    const confirmPassword = qs('#confirmPassword');
    const jurisdiction = qs('#jurisdiction');
    const tierChecked = !!qs('input[name="tier"]:checked');
    const agreeTerms = qs('#agreeTerms').checked;
    const confirmTexas = qs('#confirmTexas').checked;

    // Email
    const emailErr = qs('#email-error');
    emailErr.textContent = validateEmail(email) ? '' : 'Please enter a valid email address.';

    // Password
    const pwErr = qs('#password-error');
    pwErr.textContent = validatePassword(password.value) ? '' : 'Password must be at least 8 characters.';

    // Confirm
    const cpwErr = qs('#confirmPassword-error');
    cpwErr.textContent = (confirmPassword.value && confirmPassword.value === password.value) ? '' : 'Passwords do not match.';

    // Tier
    qs('#tier-error').textContent = tierChecked ? '' : 'Please select a membership tier.';

    // Jurisdiction
    const jurOK = jurisdiction.value === 'TX';
    qs('#jurisdiction-error').textContent = jurOK ? '' : 'We currently serve Texas only.';

    // Enable button if all true
    const allOk = validateEmail(email) && validatePassword(password.value) && (confirmPassword.value === password.value) && tierChecked && jurOK && agreeTerms && confirmTexas;
    const btn = qs('#createAccountBtn');
    btn.disabled = !allOk;
  }

  function bindPasswordToggles() {
    qsa('.password-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = btn.parentElement.querySelector('input');
        if (!input) return;
        const isPw = input.type === 'password';
        input.type = isPw ? 'text' : 'password';
        const icon = btn.querySelector('i');
        if (icon) {
          icon.classList.toggle('fa-eye');
          icon.classList.toggle('fa-eye-slash');
        }
      });
    });
  }

  function showSpinner(on) {
    const btn = qs('#createAccountBtn');
    const spinner = btn.querySelector('.btn-spinner');
    const text = btn.querySelector('.btn-text');
    if (on) {
      spinner.style.display = 'inline-block';
      text.textContent = 'Creating...';
      btn.disabled = true;
    } else {
      spinner.style.display = 'none';
      text.textContent = 'Create Account';
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    updateErrors();
    const btn = qs('#createAccountBtn');
    if (btn.disabled) return; // still invalid

    showSpinner(true);
    // Simulate account creation, then route to client portal
    setTimeout(() => {
      showSpinner(false);
      window.location.href = 'client-info.html';
    }, 900);
  }

  document.addEventListener('DOMContentLoaded', () => {
    setTierFromParam();
    bindPasswordToggles();

    // Bind validations
    ['input', 'change', 'blur'].forEach(evt => {
      qsa('#signupForm input, #signupForm select').forEach(el => {
        el.addEventListener(evt, updateErrors);
      });
    });

    const form = qs('#signupForm');
    form.addEventListener('submit', onSubmit);
    updateErrors();
  });
})();
