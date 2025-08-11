// matter-intake.js - Main Matter Intake Controller
// Handles form/AI switching, data collection, and n8n integration

class MatterIntakeController {
    constructor() {
        this.clientData = null;
        this.matterData = {};
        this.currentMethod = null;
        this.n8nWebhookUrl = 'YOUR_N8N_WEBHOOK_URL/matter-intake'; // Replace with your n8n webhook
        this.clientId = null;
        this.matterId = null;
        this.autoSaveInterval = null;
        
        this.init();
    }

    async init() {
        // Load client data from session/localStorage
        await this.loadClientData();
        
        // Initialize UI elements
        this.initializeElements();
        
        // Set up event listeners
        this.attachEventListeners();
        
        // Start auto-save
        this.startAutoSave();
        
        // Load any saved progress
        await this.loadSavedProgress();
        
        // Initialize AI chat if needed
        if (window.AIChat) {
            window.aiChat = new window.AIChat(this);
        }
    }

    initializeElements() {
        // Method selectors
        this.formMethodBtn = document.getElementById('formMethod');
        this.aiMethodBtn = document.getElementById('aiMethod');
        
        // Containers
        this.formContainer = document.getElementById('formContainer');
        this.aiChatContainer = document.getElementById('aiChatContainer');
        
        // Form elements
        this.intakeForm = document.getElementById('matterIntakeForm');
        
        // Progress indicators
        this.clientNameSpan = document.getElementById('clientName');
        this.saveStatus = document.getElementById('saveStatus');
        
        // Buttons
        this.saveProgressBtn = document.getElementById('saveProgress');
        this.saveDraftBtn = document.getElementById('saveDraft');
        this.switchToAIBtn = document.getElementById('switchToAI');
        this.switchToFormBtn = document.getElementById('switchToForm');
    }

    attachEventListeners() {
        // Method selection
        this.formMethodBtn?.addEventListener('click', () => this.selectMethod('form'));
        this.aiMethodBtn?.addEventListener('click', () => this.selectMethod('ai'));
        
        // Method switching
        this.switchToAIBtn?.addEventListener('click', () => this.selectMethod('ai'));
        this.switchToFormBtn?.addEventListener('click', () => this.selectMethod('form'));
        
        // Form submission
        this.intakeForm?.addEventListener('submit', (e) => this.handleFormSubmit(e));
        
        // Save buttons
        this.saveProgressBtn?.addEventListener('click', () => this.saveProgress());
        this.saveDraftBtn?.addEventListener('click', () => this.saveDraft());
        
        // Character counter for description
        const descriptionField = document.getElementById('matterDescription');
        descriptionField?.addEventListener('input', (e) => {
            const charCount = e.target.value.length;
            document.getElementById('charCount').textContent = charCount;
            
            // Auto-expand textarea
            e.target.style.height = 'auto';
            e.target.style.height = e.target.scrollHeight + 'px';
        });
        
        // Handle checkbox selections
        const checkboxes = document.querySelectorAll('input[name="initialPurpose"]');
        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', () => this.updateProgressIndicator());
        });
    }

    async loadClientData() {
        try {
            // Try to get client data from sessionStorage first
            const sessionData = sessionStorage.getItem('clientData');
            if (sessionData) {
                this.clientData = JSON.parse(sessionData);
            } else {
                // Fallback to localStorage
                const localData = localStorage.getItem('clientData');
                if (localData) {
                    this.clientData = JSON.parse(localData);
                }
            }
            
            // Update UI with client name
            if (this.clientData && this.clientNameSpan) {
                const fullName = `${this.clientData.firstName || ''} ${this.clientData.lastName || ''}`.trim();
                this.clientNameSpan.textContent = fullName || 'Guest';
                this.clientId = this.clientData.clientId || this.generateClientId();
            }
        } catch (error) {
            console.error('Error loading client data:', error);
            this.clientNameSpan.textContent = 'Guest';
        }
    }

    generateClientId() {
        // Generate a unique client ID if not provided by Airtable
        return 'CLI-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    }

    generateMatterId() {
        // Generate a unique matter ID
        return 'MAT-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    }

    selectMethod(method) {
        this.currentMethod = method;
        
        // Hide method selector
        document.querySelector('.intake-method-selector').style.display = 'none';
        
        // Show appropriate interface
        if (method === 'form') {
            this.formContainer.style.display = 'block';
            this.aiChatContainer.style.display = 'none';
            this.formMethodBtn?.classList.add('active');
            this.aiMethodBtn?.classList.remove('active');
        } else {
            this.formContainer.style.display = 'none';
            this.aiChatContainer.style.display = 'block';
            this.aiMethodBtn?.classList.add('active');
            this.formMethodBtn?.classList.remove('active');
            
            // Initialize AI chat if needed
            if (window.aiChat) {
                window.aiChat.initialize();
            }
        }
        
        // Save method preference
        localStorage.setItem('preferredIntakeMethod', method);
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        
        // Show loading state
        const submitBtn = this.intakeForm.querySelector('button[type="submit"]');
        const btnText = submitBtn.querySelector('.btn-text');
        const spinner = submitBtn.querySelector('.btn-spinner');
        
        btnText.style.display = 'none';
        spinner.style.display = 'inline-block';
        submitBtn.disabled = true;
        
        try {
            // Collect form data
            const formData = this.collectFormData();
            
            // Generate matter ID if not exists
            if (!this.matterId) {
                this.matterId = this.generateMatterId();
            }
            
            // Prepare data for n8n
            const payload = {
                clientId: this.clientId,
                matterId: this.matterId,
                clientData: this.clientData,
                matterData: formData,
                timestamp: new Date().toISOString(),
                intakeMethod: 'form'
            };
            
            // Send to n8n for processing
            await this.sendToN8N(payload);
            
            // Update progress indicator
            this.updateProgressIndicator('complete');
            
            // Save to Airtable via n8n
            await this.saveToAirtable(payload);
            
            // Move to document upload section
            this.showDocumentUploadFocus();
            
        } catch (error) {
            console.error('Error submitting form:', error);
            this.showError('Failed to submit matter intake. Please try again.');
        } finally {
            // Reset button state
            btnText.style.display = 'inline-block';
            spinner.style.display = 'none';
            submitBtn.disabled = false;
        }
    }

    collectFormData() {
        const formData = new FormData(this.intakeForm);
        const data = {};
        
        // Standard fields
        for (let [key, value] of formData.entries()) {
            if (data[key]) {
                // Handle multiple values (checkboxes)
                if (!Array.isArray(data[key])) {
                    data[key] = [data[key]];
                }
                data[key].push(value);
            } else {
                data[key] = value;
            }
        }
        
        // Add metadata
        data.submittedAt = new Date().toISOString();
        data.intakeMethod = this.currentMethod;
        
        return data;
    }

    async sendToN8N(payload) {
        try {
            const response = await fetch(this.n8nWebhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });
            
            if (!response.ok) {
                throw new Error('n8n webhook failed');
            }
            
            const result = await response.json();
            
            // Store any returned IDs or data
            if (result.airtableRecordId) {
                this.matterData.airtableRecordId = result.airtableRecordId;
            }
            
            return result;
        } catch (error) {
            console.error('n8n communication error:', error);
            // Fallback to local storage if n8n is unavailable
            this.saveToLocalStorage(payload);
            throw error;
        }
    }

    async saveToAirtable(data) {
        // This will be handled by n8n workflow
        // The webhook will trigger n8n to:
        // 1. Create/update client record in Airtable
        // 2. Create matter record linked to client
        // 3. Generate and assign IDs
        // 4. Trigger any additional automations
        
        const airtablePayload = {
            action: 'create_matter',
            baseId: 'YOUR_AIRTABLE_BASE_ID', // Replace with actual
            tables: {
                clients: 'Clients',
                matters: 'Matters'
            },
            data: data
        };
        
        // Send to specific n8n Airtable webhook
        return this.sendToN8N(airtablePayload);
    }

    startAutoSave() {
        // Auto-save every 30 seconds
        this.autoSaveInterval = setInterval(() => {
            this.autoSave();
        }, 30000);
    }

    async autoSave() {
        if (this.currentMethod === 'form') {
            const formData = this.collectFormData();
            this.saveToLocalStorage({
                method: 'form',
                data: formData,
                timestamp: new Date().toISOString()
            });
            
            // Update save indicator
            this.updateSaveStatus('saving');
            
            // Simulate save delay
            setTimeout(() => {
                this.updateSaveStatus('saved');
            }, 1000);
        }
    }

    saveToLocalStorage(data) {
        try {
            const key = `matter_intake_${this.clientId || 'temp'}`;
            localStorage.setItem(key, JSON.stringify({
                ...data,
                lastSaved: new Date().toISOString()
            }));
            return true;
        } catch (error) {
            console.error('Failed to save to localStorage:', error);
            return false;
        }
    }

    async loadSavedProgress() {
        try {
            const key = `matter_intake_${this.clientId || 'temp'}`;
            const saved = localStorage.getItem(key);
            
            if (saved) {
                const data = JSON.parse(saved);
                
                // Check if data is recent (within 7 days)
                const savedDate = new Date(data.lastSaved);
                const daysSince = (Date.now() - savedDate.getTime()) / (1000 * 60 * 60 * 24);
                
                if (daysSince < 7) {
                    // Restore form data
                    if (data.method === 'form' && data.data) {
                        this.restoreFormData(data.data);
                    }
                    
                    // Show restoration message
                    this.showNotification('Previous progress restored', 'info');
                }
            }
        } catch (error) {
            console.error('Error loading saved progress:', error);
        }
    }

    restoreFormData(data) {
        Object.keys(data).forEach(key => {
            const element = this.intakeForm.querySelector(`[name="${key}"]`);
            
            if (element) {
                if (element.type === 'checkbox') {
                    const values = Array.isArray(data[key]) ? data[key] : [data[key]];
                    const checkboxes = this.intakeForm.querySelectorAll(`[name="${key}"]`);
                    checkboxes.forEach(cb => {
                        cb.checked = values.includes(cb.value);
                    });
                } else {
                    element.value = data[key];
                    
                    // Trigger input event for character counter
                    if (key === 'matterDescription') {
                        element.dispatchEvent(new Event('input'));
                    }
                }
            }
        });
    }

    async saveProgress() {
        const formData = this.collectFormData();
        this.saveToLocalStorage({
            method: 'form',
            data: formData,
            timestamp: new Date().toISOString()
        });
        
        this.showNotification('Progress saved successfully', 'success');
        this.updateSaveStatus('saved');
    }

    async saveDraft() {
        const data = this.currentMethod === 'form' 
            ? this.collectFormData() 
            : window.aiChat?.getConversationData();
        
        const draftPayload = {
            clientId: this.clientId,
            matterId: this.matterId || this.generateMatterId(),
            status: 'draft',
            data: data,
            savedAt: new Date().toISOString()
        };
        
        try {
            await this.sendToN8N({
                action: 'save_draft',
                ...draftPayload
            });
            
            this.showNotification('Draft saved successfully', 'success');
        } catch (error) {
            // Fallback to local storage
            this.saveToLocalStorage(draftPayload);
            this.showNotification('Draft saved locally', 'info');
        }
    }

    updateProgressIndicator(status = 'in-progress') {
        const matterItem = document.getElementById('matterProgressItem');
        const documentsItem = document.getElementById('documentsProgressItem');
        
        if (status === 'complete') {
            matterItem.querySelector('i').className = 'fa-solid fa-check-circle progress-icon--complete';
            matterItem.querySelector('span').textContent = 'Matter Details Complete';
            
            // Highlight documents section
            documentsItem.querySelector('i').className = 'fa-solid fa-clock progress-icon--pending';
            documentsItem.classList.add('highlight');
        }
    }

    updateSaveStatus(status) {
        const statusElement = document.getElementById('saveStatus');
        const icon = statusElement.previousElementSibling;
        
        switch(status) {
            case 'saving':
                icon.className = 'fa-solid fa-spinner fa-spin';
                statusElement.textContent = 'Saving...';
                break;
            case 'saved':
                icon.className = 'fa-solid fa-check-circle';
                statusElement.textContent = 'All changes saved';
                break;
            case 'error':
                icon.className = 'fa-solid fa-exclamation-triangle';
                statusElement.textContent = 'Save failed';
                break;
        }
    }

    showDocumentUploadFocus() {
        // Scroll to document upload section
        const uploadSection = document.querySelector('.document-upload-section');
        uploadSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        // Add highlight effect
        uploadSection.classList.add('highlight-section');
        setTimeout(() => {
            uploadSection.classList.remove('highlight-section');
        }, 3000);
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification--${type}`;
        notification.innerHTML = `
            <i class="fa-solid fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;
        
        // Add to page
        document.body.appendChild(notification);
        
        // Trigger animation
        setTimeout(() => notification.classList.add('show'), 100);
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    // Cleanup
    destroy() {
        if (this.autoSaveInterval) {
            clearInterval(this.autoSaveInterval);
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.matterIntake = new MatterIntakeController();
});

// Handle page unload
window.addEventListener('beforeunload', (e) => {
    if (window.matterIntake?.currentMethod && !window.matterIntake?.formSubmitted) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
    }
});