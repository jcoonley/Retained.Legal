/**
 * Client Information Page JavaScript
 * Handles form validation, phone formatting, and form submission
 * Modified: August 6, 2025
 */

document.addEventListener('DOMContentLoaded', function() {
    initClientInfoForm();
    initPhoneFormatting();
});

/**
 * Initialize Client Information Form
 */
function initClientInfoForm() {
    const form = document.getElementById('clientInfoForm');
    const firstNameInput = document.getElementById('firstName');
    const lastNameInput = document.getElementById('lastName');
    const emailInput = document.getElementById('email');
    const phoneInput = document.getElementById('phone');
    
    if (!form) return;
    
    // Real-time validation
    firstNameInput.addEventListener('input', () => validateName(firstNameInput, 'First name'));
    firstNameInput.addEventListener('blur', () => validateName(firstNameInput, 'First name'));
    
    lastNameInput.addEventListener('input', () => validateName(lastNameInput, 'Last name'));
    lastNameInput.addEventListener('blur', () => validateName(lastNameInput, 'Last name'));
    
    emailInput.addEventListener('input', () => validateEmail(emailInput));
    emailInput.addEventListener('blur', () => validateEmail(emailInput));
    
    phoneInput.addEventListener('input', () => validatePhone(phoneInput));
    phoneInput.addEventListener('blur', () => validatePhone(phoneInput));
    
    // Form submission
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const isFirstNameValid = validateName(firstNameInput, 'First name');
        const isLastNameValid = validateName(lastNameInput, 'Last name');
        const isEmailValid = validateEmail(emailInput);
        const isPhoneValid = validatePhone(phoneInput);
        
        // Check if all fields are valid
        if (!isFirstNameValid || !isLastNameValid || !isEmailValid || !isPhoneValid) {
            showNotification('Please correct the errors before submitting.', 'error');
            return;
        }
        
        // Show loading state
        const submitBtn = document.getElementById('submitForm');
        const btnText = submitBtn.querySelector('.btn-text');
        const btnSpinner = submitBtn.querySelector('.btn-spinner');
        
        submitBtn.disabled = true;
        btnText.textContent = 'Processing...';
        btnSpinner.style.display = 'inline-block';
        
        // Collect form data
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());
        
        // Add client ID
        data.clientId = 'CLT-' + Date.now();
        data.timestamp = new Date().toISOString();
        
        // Store client data for matter intake
        storeClientData(data);
        
        // Submit to n8n webhook (simulate in development)
        submitToN8n(data)
            .then(response => {
                console.log('Form data submitted:', data);
                
                // Show success message with link to matter intake
                showSuccessWithNextSteps();
                
                // Reset form state
                submitBtn.disabled = false;
                btnText.textContent = 'Submit Information';
                btnSpinner.style.display = 'none';
                
                // Clear saved draft
                localStorage.removeItem('clientFormDraft');
            })
            .catch(error => {
                console.error('Error submitting form:', error);
                showNotification('There was an error submitting your information. Please try again.', 'error');
                
                // Reset button state
                submitBtn.disabled = false;
                btnText.textContent = 'Submit Information';
                btnSpinner.style.display = 'none';
            });
    });
    
    /**
     * Store client data for matter intake connection
     * @param {Object} data - Client form data
     */
    function storeClientData(data) {
        // Store in localStorage (would be more secure in production)
        localStorage.setItem('clientData', JSON.stringify(data));
        console.log('Client data stored for matter intake connection', data);
    }
    
    /**
     * Submit data to n8n webhook
     * @param {Object} data - Form data to submit
     * @returns {Promise}
     */
    async function submitToN8n(data) {
        // This would be the actual n8n webhook URL in production
        const webhookUrl = '/api/client-intake';
        
        try {
            // In production, this would be a real API call
            // const response = await fetch(webhookUrl, {
            //     method: 'POST',
            //     headers: {
            //         'Content-Type': 'application/json',
            //     },
            //     body: JSON.stringify({
            //         action: 'create_client',
            //         data: data
            //     })
            // });
            
            // For development, simulate success
            console.log('Development mode: Simulating successful submission', data);
            
            // Return simulated response
            return new Promise(resolve => {
                setTimeout(() => {
                    resolve({
                        success: true,
                        clientId: data.clientId
                    });
                }, 2000);
            });
        } catch (error) {
            console.error('n8n submission error:', error);
            throw error;
        }
    }
    
    /**
     * Show success notification with next steps
     */
    function showSuccessWithNextSteps() {
        // Create custom notification with next steps button
        const notification = document.createElement('div');
        notification.className = 'notification notification--success notification--large';
        notification.innerHTML = `
            <div class="notification__content">
                <i class="notification__icon fa-solid fa-check-circle"></i>
                <div class="notification__message-container">
                    <span class="notification__message">Client information submitted successfully!</span>
                    <p class="notification__submessage">You can now continue to the Matter Intake process.</p>
                    <div class="notification__actions">
                        <button class="btn btn--primary" onclick="window.location.href='matter-intake.html'">Continue to Matter Intake</button>
                    </div>
                </div>
                <button class="notification__close" aria-label="Close notification">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        const closeButton = notification.querySelector('.notification__close');
        closeButton.addEventListener('click', () => notification.remove());
        
        setTimeout(() => {
            notification.classList.add('notification--show');
        }, 100);
    }
}

/**
 * Name validation
 */
function validateName(input, fieldName) {
    const name = input.value.trim();
    const errorElement = document.getElementById(input.id + '-error');
    
    if (!name) {
        showError(errorElement, `${fieldName} is required`);
        return false;
    }
    
    if (name.length < 2) {
        showError(errorElement, `${fieldName} must be at least 2 characters long`);
        return false;
    }
    
    if (!/^[a-zA-Z\s\-'\.]+$/.test(name)) {
        showError(errorElement, `${fieldName} can only contain letters, spaces, hyphens, apostrophes, and periods`);
        return false;
    }
    
    clearError(errorElement);
    return true;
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
 * Phone validation
 */
function validatePhone(input) {
    const phone = input.value.trim();
    const errorElement = document.getElementById('phone-error');
    
    if (!phone) {
        showError(errorElement, 'Phone number is required');
        return false;
    }
    
    // Remove all non-digits for validation
    const digitsOnly = phone.replace(/\D/g, '');
    
    if (digitsOnly.length < 10) {
        showError(errorElement, 'Phone number must be at least 10 digits');
        return false;
    }
    
    if (digitsOnly.length > 11) {
        showError(errorElement, 'Phone number cannot exceed 11 digits');
        return false;
    }
    
    clearError(errorElement);
    return true;
}

/**
 * Initialize phone number formatting
 */
function initPhoneFormatting() {
    const phoneInput = document.getElementById('phone');
    
    if (!phoneInput) return;
    
    phoneInput.addEventListener('input', function(e) {
        let value = e.target.value.replace(/\D/g, ''); // Remove all non-digits
        let formattedValue = '';
        
        if (value.length > 0) {
            if (value.length <= 3) {
                formattedValue = `(${value}`;
            } else if (value.length <= 6) {
                formattedValue = `(${value.slice(0, 3)}) ${value.slice(3)}`;
            } else if (value.length <= 10) {
                formattedValue = `(${value.slice(0, 3)}) ${value.slice(3, 6)}-${value.slice(6)}`;
            } else {
                formattedValue = `+${value.slice(0, 1)} (${value.slice(1, 4)}) ${value.slice(4, 7)}-${value.slice(7, 11)}`;
            }
        }
        
        e.target.value = formattedValue;
    });
    
    // Handle backspace for better UX
    phoneInput.addEventListener('keydown', function(e) {
        if (e.key === 'Backspace') {
            const value = e.target.value;
            const lastChar = value.slice(-1);
            
            // If last character is a formatting character, remove it too
            if ([' ', ')', '-', '('].includes(lastChar)) {
                e.target.value = value.slice(0, -1);
            }
        }
    });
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
    
    // Auto-remove after 7 seconds for success messages
    const autoRemoveTime = type === 'success' ? 7000 : 5000;
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, autoRemoveTime);
    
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
 * Auto-save functionality (optional)
 */
function initAutoSave() {
    const form = document.getElementById('clientInfoForm');
    const inputs = form.querySelectorAll('input, select, textarea');
    
    inputs.forEach(input => {
        input.addEventListener('change', function() {
            const formData = new FormData(form);
            const data = Object.fromEntries(formData.entries());
            
            // Save to localStorage (for demo - use secure storage in production)
            localStorage.setItem('clientInfoDraft', JSON.stringify(data));
        });
    });
    
    // Load saved data on page load
    const savedData = localStorage.getItem('clientInfoDraft');
    if (savedData) {
        const data = JSON.parse(savedData);
        Object.keys(data).forEach(key => {
            const input = form.querySelector(`[name="${key}"]`);
            if (input) {
                input.value = data[key];
            }
        });
    }
}

/**
 * Accessibility improvements
 */
document.addEventListener('keydown', function(e) {
    // Escape key to close notifications
    if (e.key === 'Escape') {
        const notification = document.querySelector('.notification');
        if (notification) {
            notification.remove();
        }
    }
});
