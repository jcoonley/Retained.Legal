/**
 * Sign In Page JavaScript
 * Handles form validation, password toggle, and authentication
 * Modified: August 6, 2025
 */

document.addEventListener('DOMContentLoaded', function() {
    try { window.Auth?.redirectIfAuthenticated('education.html'); } catch (_) {}
    initSignInForm();
    initPasswordToggle();
    initSocialSignIn();
    initGoogleSignIn();
});

/**
 * Initialize Sign In Form
 */
function initSignInForm() {
    const form = document.getElementById('signinForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const submitButton = form.querySelector('.signin-btn');
    
    if (!form) return;
    
    // Real-time validation
    emailInput.addEventListener('input', () => validateEmail(emailInput));
    emailInput.addEventListener('blur', () => validateEmail(emailInput));
    
    passwordInput.addEventListener('input', () => validatePassword(passwordInput));
    passwordInput.addEventListener('blur', () => validatePassword(passwordInput));
    
    // Form submission
    form.addEventListener('submit', handleFormSubmit);
    
    /**
     * Handle form submission
     */
    function handleFormSubmit(e) {
        e.preventDefault();
        
        const isEmailValid = validateEmail(emailInput);
        const isPasswordValid = validatePassword(passwordInput);
        
        if (isEmailValid && isPasswordValid) {
            submitForm(form, submitButton);
        }
    }
    
    /**
     * Submit form with loading state
     */
    function submitForm(form, button) {
        const btnText = button.querySelector('.btn-text');
        const btnSpinner = button.querySelector('.btn-spinner');
        
        // Show loading state
        button.disabled = true;
        btnText.textContent = 'Signing In...';
        btnSpinner.style.display = 'inline-block';
        
        // Simulate API call (replace with actual authentication)
        setTimeout(() => {
            // Reset button state
            button.disabled = false;
            btnText.textContent = 'Sign In';
            btnSpinner.style.display = 'none';
            
            // For demo purposes, show success message
            showNotification('Sign in successful! Redirecting...', 'success');
            
            // Redirect after successful sign in (replace with actual redirect)
            setTimeout(() => {
                window.location.href = 'education.html'; 
            }, 1500);
        }, 2000);
    }
}

/**
 * Email validation
 */
function validateEmail(input) {
    const email = input.value.trim();
    const errorElement = document.getElementById('email-error');
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (!email) {
        showError(errorElement, 'Email address is required');
        return false;
    }
    
    if (!emailRegex.test(email)) {
        showError(errorElement, 'Please enter a valid email address');
        return false;
    }
    
    clearError(errorElement);
    return true;
}

/**
 * Password validation
 */
function validatePassword(input) {
    const password = input.value;
    const errorElement = document.getElementById('password-error');
    
    if (!password) {
        showError(errorElement, 'Password is required');
        return false;
    }
    
    if (password.length < 6) {
        showError(errorElement, 'Password must be at least 6 characters long');
        return false;
    }
    
    clearError(errorElement);
    return true;
}

/**
 * Show validation error
 */
function showError(element, message) {
    element.textContent = message;
    element.style.display = 'flex';
}

/**
 * Clear validation error
 */
function clearError(element) {
    element.textContent = '';
    element.style.display = 'none';
}

/**
 * Initialize password visibility toggle
 */
function initPasswordToggle() {
    const passwordInput = document.getElementById('password');
    const toggleButton = document.querySelector('.password-toggle');
    
    if (!passwordInput || !toggleButton) return;
    
    toggleButton.addEventListener('click', function() {
        const isPassword = passwordInput.type === 'password';
        const icon = toggleButton.querySelector('i');
        
        if (isPassword) {
            passwordInput.type = 'text';
            icon.classList.remove('fa-eye');
            icon.classList.add('fa-eye-slash');
            toggleButton.setAttribute('aria-label', 'Hide password');
        } else {
            passwordInput.type = 'password';
            icon.classList.remove('fa-eye-slash');
            icon.classList.add('fa-eye');
            toggleButton.setAttribute('aria-label', 'Show password');
        }
    });
}

/**
 * Initialize social sign in buttons
 */
function initSocialSignIn() {
    const socialButtons = document.querySelectorAll('.social-btn');
    
    socialButtons.forEach(button => {
        button.addEventListener('click', function() {
            const provider = this.getAttribute('data-provider');
            handleSocialSignIn(provider, this);
        });
    });
}

/**
 * Initialize Google Identity Services sign-in
 */
function initGoogleSignIn() {
    const cfg = window.APP_CONFIG || {};
    const autoDev = new URLSearchParams(window.location.search).get('auto_dev') === '1';
    const autoDevFlag = (function(){
        try { return localStorage.getItem('rl_auto_dev') === '1'; } catch(_) { return false; }
    })();
    // Dev fallback if GIS not configured
    if (!cfg.GOOGLE_OAUTH_CLIENT_ID) {
        if (autoDev || autoDevFlag) {
            try { localStorage.setItem('rl_auto_dev', '1'); } catch (_) {}
            try { console.log('Auto-dev: triggering devSignIn (param or flag)'); } catch(_) {}
            devSignIn();
            return;
        } else {
            const el = document.getElementById('googleSignInBtn');
            if (!el) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn--outline btn--full social-btn';
            try {
                const base = window.Auth?.getBackendBase ? window.Auth.getBackendBase() : '';
                btn.textContent = base ? 'Dev Sign-In (backend)' : 'Dev Sign-In (no backend)';
            } catch (_) {
                btn.textContent = 'Dev Sign-In (no backend)';
            }
            btn.addEventListener('click', devSignIn);
            el.appendChild(btn);
            try { console.warn('GOOGLE_OAUTH_CLIENT_ID missing. Showing Dev Sign-In fallback.'); } catch(_) {}
            return;
        }
    }
    const el = document.getElementById('googleSignInBtn');
    if (!el) return;
    if (window.Auth) {
        Auth.initGoogle({ buttonId: 'googleSignInBtn' });
    } else {
        console.warn('Auth module not loaded; cannot init Google Sign-In');
    }
}

async function devSignIn() {
    try {
        const base = window.Auth?.getBackendBase ? window.Auth.getBackendBase() : '';
        if (base && window.Auth?.handleGoogleCredential) {
            try {
                await window.Auth.handleGoogleCredential('dev');
                return;
            } catch (e) {
                console.warn('Backend dev sign-in failed, falling back to no-backend mode:', e?.message || e);
            }
        }
        // Pure front-end dev sign-in (no backend)
        const user = { email: 'dev@example.com', name: 'Dev User' };
        window.Auth?.saveSession('dev-token', user);
        showNotification('Dev sign-in successful (no backend).', 'success');
        setTimeout(() => window.location.assign('onboarding.html'), 600);
    } catch (e) {
        console.error(e);
        showNotification('Dev sign-in failed', 'error');
    }
}

/**
 * Handle social sign in
 */
function handleSocialSignIn(provider, button) {
    const originalText = button.textContent;
    
    // Show loading state
    button.disabled = true;
    button.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Connecting...`;
    
    // Simulate social sign in (replace with actual OAuth implementation)
    setTimeout(() => {
        // Reset button state
        button.disabled = false;
        button.innerHTML = originalText;
        
        // For demo purposes, show message
        showNotification(`${provider.charAt(0).toUpperCase() + provider.slice(1)} sign in initiated`, 'info');
        
        // In a real implementation, this would redirect to OAuth provider
        console.log(`Initiating ${provider} OAuth flow`);
    }, 1500);
}

/**
 * Show notification message
 */
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification--${type}`;
    notification.innerHTML = `
        <div class="notification__content">
            <i class="notification__icon fa-solid ${getNotificationIcon(type)}"></i>
            <span class="notification__message">${message}</span>
            <button class="notification__close" aria-label="Close notification">
                <i class="fa-solid fa-times"></i>
            </button>
        </div>
    `;
    
    // Add to page
    document.body.appendChild(notification);
    
    // Add close functionality
    const closeButton = notification.querySelector('.notification__close');
    closeButton.addEventListener('click', () => notification.remove());
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 5000);
    
    // Animate in
    setTimeout(() => {
        notification.classList.add('notification--show');
    }, 100);
}

/**
 * Get notification icon based on type
 */
function getNotificationIcon(type) {
    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };
    return icons[type] || icons.info;
}

/**
 * Forgot password handler (placeholder)
 */
document.addEventListener('click', function(e) {
    if (e.target.matches('.forgot-link')) {
        e.preventDefault();
        showNotification('Password reset functionality will be implemented soon', 'info');
    }
});

/**
 * Keyboard accessibility improvements
 */
document.addEventListener('keydown', function(e) {
    // Enter key on social buttons
    if (e.key === 'Enter' && e.target.matches('.social-btn')) {
        e.target.click();
    }
    
    // Escape key to close notifications
    if (e.key === 'Escape') {
        const notification = document.querySelector('.notification');
        if (notification) {
            notification.remove();
        }
    }
});
