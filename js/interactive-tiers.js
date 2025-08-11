/**
 * Interactive Membership Tiers
 * Handles click selection and hover animations
 * Created: August 6, 2025
 */

class InteractiveTiers {
    constructor() {
        this.selectedTier = null;
        this.init();
    }

    init() {
        this.bindEvents();
        this.setDefaultSelection();
    }

    bindEvents() {
        // Get all tier cards
        const tierCards = document.querySelectorAll('.tier-card');
        
        tierCards.forEach(card => {
            // Click event for selection
            card.addEventListener('click', (e) => {
                e.preventDefault();
                this.selectTier(card);
            });

            // Keyboard accessibility
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.selectTier(card);
                }
            });

            // Add tabindex for keyboard navigation
            card.setAttribute('tabindex', '0');
            card.setAttribute('role', 'button');
            card.setAttribute('aria-pressed', 'false');
        });

        // Handle tier buttons (Learn More, etc.)
        const tierButtons = document.querySelectorAll('.tier-card .btn');
        tierButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent card selection when clicking button
                const tierCard = button.closest('.tier-card');
                this.selectTier(tierCard);
                
                // Handle button action based on tier
                const tierName = this.getTierName(tierCard);
                this.handleTierAction(tierName, button);
            });
        });
    }

    selectTier(selectedCard) {
        // Remove selected class from all cards
        const allCards = document.querySelectorAll('.tier-card');
        allCards.forEach(card => {
            card.classList.remove('selected');
            card.setAttribute('aria-pressed', 'false');
        });

        // Add selected class to clicked card
        selectedCard.classList.add('selected');
        selectedCard.setAttribute('aria-pressed', 'true');
        
        // Store selected tier
        this.selectedTier = this.getTierName(selectedCard);
        
        // Trigger custom event
        this.dispatchTierSelectEvent(this.selectedTier);
        
        // Add visual feedback
        this.showSelectionFeedback(selectedCard);
    }

    getTierName(card) {
        // Get tier name from card title or data attribute
        const titleElement = card.querySelector('h3');
        if (titleElement) {
            return titleElement.textContent.trim().toLowerCase();
        }
        return card.dataset.tier || 'unknown';
    }

    handleTierAction(tierName, button) {
        const buttonText = button.textContent.trim().toLowerCase();
        
        if (buttonText.includes('learn more')) {
            this.showTierDetails(tierName);
        } else if (buttonText.includes('contact')) {
            this.initiateContact(tierName);
        } else if (buttonText.includes('get started') || buttonText.includes('sign up')) {
            this.initiateSignup(tierName);
        }
    }

    showTierDetails(tierName) {
        // You can implement a modal or redirect to details page
        console.log(`Showing details for ${tierName} tier`);
        
        // Example: Show more information
        this.showNotification(`Learn more about our ${tierName} tier`, 'info');
    }

    initiateContact(tierName) {
        // Redirect to contact form or open contact modal
        console.log(`Initiating contact for ${tierName} tier`);
        
        // Example: Scroll to contact section or open contact form
        const contactSection = document.querySelector('#contact');
        if (contactSection) {
            contactSection.scrollIntoView({ behavior: 'smooth' });
        } else {
            // Fallback to mailto to maintain consistent contact behavior sitewide
            window.location.href = 'mailto:contact@retained.legal';
        }

        this.showNotification(`Let's discuss our ${tierName} tier for your needs`, 'success');
    }

    initiateSignup(tierName) {
        // Redirect to signup page or open signup modal
        console.log(`Initiating signup for ${tierName} tier`);
        
        // Redirect to signup with tier pre-selected
        const signupUrl = `signup.html?tier=${encodeURIComponent(tierName)}`;
        window.location.href = signupUrl;
        
        this.showNotification(`Starting signup process for ${tierName} tier`, 'success');
    }

    setDefaultSelection() {
        // Select the "Professional" tier by default (most popular)
        const professionalTier = document.querySelector('.tier-card[data-tier="professional"]') ||
                                document.querySelector('.tier-card:nth-child(2)'); // Fallback to middle card
        
        if (professionalTier) {
            setTimeout(() => {
                this.selectTier(professionalTier);
            }, 500); // Small delay for visual effect
        }
    }

    showSelectionFeedback(card) {
        // Add a temporary pulse effect
        card.style.animation = 'tierSelectPulse 0.6s ease-out';
        
        setTimeout(() => {
            card.style.animation = '';
        }, 600);
    }

    dispatchTierSelectEvent(tierName) {
        // Dispatch custom event for other components to listen to
        const event = new CustomEvent('tierSelected', {
            detail: {
                tier: tierName,
                timestamp: new Date().toISOString()
            }
        });
        
        document.dispatchEvent(event);
    }

    showNotification(message, type = 'info') {
        // Simple notification system
        const notification = document.createElement('div');
        notification.className = `tier-notification tier-notification--${type}`;
        notification.textContent = message;
        
        // Style the notification
        Object.assign(notification.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            background: type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6',
            color: 'white',
            padding: '1rem 1.5rem',
            borderRadius: '10px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
            zIndex: '10000',
            transform: 'translateX(100%)',
            transition: 'transform 0.3s ease',
            maxWidth: '300px',
            fontSize: '0.9rem',
            fontWeight: '500'
        });
        
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    // Public method to get currently selected tier
    getSelectedTier() {
        return this.selectedTier;
    }

    // Public method to programmatically select a tier
    selectTierByName(tierName) {
        const tierCard = document.querySelector(`[data-tier="${tierName}"]`);
        if (tierCard) {
            this.selectTier(tierCard);
        }
    }
}

// CSS for pulse animation
const style = document.createElement('style');
style.textContent = `
    @keyframes tierSelectPulse {
        0% { transform: translateY(-10px) scale(1.02); }
        50% { transform: translateY(-12px) scale(1.04); }
        100% { transform: translateY(-10px) scale(1.02); }
    }
`;
document.head.appendChild(style);

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.interactiveTiers = new InteractiveTiers();
});

// Listen for tier selection events (example usage)
document.addEventListener('tierSelected', (event) => {
    console.log('Tier selected:', event.detail);
    
    // You can add additional logic here, such as:
    // - Updating pricing displays
    // - Showing/hiding features
    // - Tracking analytics
    // - Updating forms with selected tier
});
