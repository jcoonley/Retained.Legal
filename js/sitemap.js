/**
 * Site Map and Navigation Functionality
 * Manages sitemap display and cross-page navigation
 * Modified: August 6, 2025
 */

document.addEventListener('DOMContentLoaded', function() {
    // Initialize sitemap toggle functionality
    initSitemapToggle();
    
    // Initialize client intake connection if on relevant page
    if (document.querySelector('.client-info-page')) {
        initClientIntakeConnections();
    }
    
    // Initialize matter intake connection if on relevant page
    if (document.querySelector('.matter-intake-page')) {
        initMatterIntakeConnections();
    }
});

/**
 * Initialize sitemap toggle functionality
 */
function initSitemapToggle() {
    const sitemapToggle = document.getElementById('sitemap-toggle');
    const sitemapContent = document.getElementById('sitemap-content');
    
    if (!sitemapToggle || !sitemapContent) return;
    
    // Initialize ARIA relationships and defaults
    if (!sitemapToggle.getAttribute('aria-controls')) {
        sitemapToggle.setAttribute('aria-controls', 'sitemap-content');
    }
    sitemapToggle.setAttribute('aria-expanded', 'false');
    sitemapContent.setAttribute('aria-hidden', 'true');
    
    sitemapToggle.addEventListener('click', function(e) {
        e.preventDefault();
        
        const isExpanded = sitemapContent.classList.contains('expanded');
        
        // Toggle expanded class
        sitemapContent.classList.toggle('expanded');
        
        // Update aria attributes
        const nowExpanded = !isExpanded;
        sitemapToggle.setAttribute('aria-expanded', String(nowExpanded));
        sitemapContent.setAttribute('aria-hidden', String(!nowExpanded));
        
        // Update icon
        const icon = sitemapToggle.querySelector('i');
        if (icon) {
            icon.classList.toggle('fa-chevron-down');
            icon.classList.toggle('fa-chevron-up');
        }
        
        // Update text
        const text = sitemapToggle.querySelector('span');
        if (text) {
            text.textContent = isExpanded ? 'View Full Sitemap' : 'Hide Sitemap';
        }
    });
}

/**
 * Initialize client intake connections
 * Links client data with matter intake and n8n workflow
 */
function initClientIntakeConnections() {
    const clientInfoForm = document.getElementById('clientInfoForm');
    
    if (!clientInfoForm) return;
    
    // Override form submission to connect with n8n
    clientInfoForm.addEventListener('submit', function(e) {
        const originalSubmit = clientInfoForm.onsubmit;
        
        // Store client data in localStorage for matter intake to access
        storeClientData();
        
        // If there's already a submit handler, let it run
        if (typeof originalSubmit === 'function') {
            return originalSubmit(e);
        }
    });
    
    function storeClientData() {
        const formData = new FormData(clientInfoForm);
        const clientData = Object.fromEntries(formData.entries());
        
        // Add metadata
        clientData.clientId = 'CLT-' + Date.now();
        clientData.timestamp = new Date().toISOString();
        
        // Save to localStorage (encrypted in production)
        localStorage.setItem('clientData', JSON.stringify(clientData));
        
        console.log('Client data stored for matter intake connection', clientData);
    }
}

/**
 * Initialize matter intake connections
 * Ensures matter intake receives client data and connects with n8n
 */
function initMatterIntakeConnections() {
    // Check for client data on page load
    checkClientDataStatus();
    
    function checkClientDataStatus() {
        const clientData = localStorage.getItem('clientData');
        const statusBar = document.createElement('div');
        statusBar.className = 'client-data-status';
        
        if (clientData) {
            try {
                const data = JSON.parse(clientData);
                statusBar.classList.add('connected');
                statusBar.innerHTML = `
                    <div class="status-icon"><i class="fa-solid fa-link"></i></div>
                    <div class="status-message">
                        <strong>Client Connected:</strong> ${data.firstName || ''} ${data.lastName || ''}
                    </div>
                `;
                
                // Insert at the top of the matter intake form
                const formHeader = document.querySelector('.matter-intake-header');
                if (formHeader) {
                    formHeader.after(statusBar);
                }
                
                console.log('Client data found and connected to matter intake');
            } catch (error) {
                console.error('Error parsing client data', error);
            }
        }
    }
}

/**
 * Navigate to matter intake with client data
 * Used from client info page
 */
function navigateToMatterIntake() {
    window.location.href = 'matter-intake.html';
}
