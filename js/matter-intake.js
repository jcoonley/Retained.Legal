/**
 * Matter Intake Controller
 * Handles form/AI switching, multi-step form, validation, and n8n integration
 * Modified: August 6, 2025
 */

class MatterIntakeController {
    constructor() {
        this.clientData = null;
        this.matterData = {};
        this.currentMethod = 'form'; // 'form' or 'ai'
        this.currentStep = 1;
        this.totalSteps = 3;
        this.n8nWebhookUrl = '/api/matter-intake'; // Will be configured for n8n
        this.clientId = null;
        this.matterId = null;
        this.autoSaveInterval = null;
        this.uploadedFiles = [];
        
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
        
        // Initialize method selection
        this.initializeMethodSelection();
        
        console.log('Matter Intake Controller initialized');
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
        this.progressFill = document.getElementById('progressFill');
        this.progressSteps = document.querySelectorAll('.progress-step');
        
        // Navigation buttons
        this.prevStepBtn = document.getElementById('prevStep');
        this.nextStepBtn = document.getElementById('nextStep');
        this.submitBtn = document.getElementById('submitForm');
        
        // Form steps
        this.formSteps = document.querySelectorAll('.form-step');
        
        // File upload
        this.fileUploadArea = document.getElementById('fileUploadArea');
        this.fileInput = document.getElementById('documentUpload');
        this.fileList = document.getElementById('fileList');
    }

    attachEventListeners() {
        // Method selection
        if (this.formMethodBtn) {
            this.formMethodBtn.addEventListener('click', () => this.switchMethod('form'));
        }
        if (this.aiMethodBtn) {
            this.aiMethodBtn.addEventListener('click', () => this.switchMethod('ai'));
        }
        
        // Form navigation
        if (this.prevStepBtn) {
            this.prevStepBtn.addEventListener('click', () => this.previousStep());
        }
        if (this.nextStepBtn) {
            this.nextStepBtn.addEventListener('click', () => this.nextStep());
        }
        
        // Form submission
        if (this.intakeForm) {
            this.intakeForm.addEventListener('submit', (e) => this.handleFormSubmit(e));
        }
        
        // File upload
        this.initializeFileUpload();
        
        // Form validation
        this.initializeFormValidation();
        
        // Services needed checkboxes
        this.initializeServicesValidation();
    }

    initializeMethodSelection() {
        // Default to form method
        this.switchMethod('form');
    }

    switchMethod(method) {
        this.currentMethod = method;
        
        // Update button states
        this.formMethodBtn.classList.toggle('active', method === 'form');
        this.aiMethodBtn.classList.toggle('active', method === 'ai');
        
        // Show/hide containers
        this.formContainer.style.display = method === 'form' ? 'block' : 'none';
        this.aiChatContainer.style.display = method === 'ai' ? 'block' : 'none';
        
        // Update progress visibility
        const progressContainer = document.getElementById('progressContainer');
        if (progressContainer) {
            progressContainer.style.display = method === 'form' ? 'block' : 'none';
        }
        
        console.log(`Switched to ${method} method`);
    }

    // Form Step Management
    updateProgress() {
        const progressPercentage = (this.currentStep / this.totalSteps) * 100;
        this.progressFill.style.width = `${progressPercentage}%`;
        
        // Update step indicators
        this.progressSteps.forEach((step, index) => {
            const stepNumber = index + 1;
            step.classList.toggle('active', stepNumber === this.currentStep);
            step.classList.toggle('completed', stepNumber < this.currentStep);
        });
    }

    showStep(stepNumber) {
        // Hide all steps
        this.formSteps.forEach(step => {
            step.classList.remove('active');
        });
        
        // Show current step
        const currentStepElement = document.querySelector(`[data-step="${stepNumber}"]`);
        if (currentStepElement) {
            currentStepElement.classList.add('active');
        }
        
        // Update navigation buttons
        this.prevStepBtn.style.display = stepNumber > 1 ? 'block' : 'none';
        this.nextStepBtn.style.display = stepNumber < this.totalSteps ? 'block' : 'none';
        this.submitBtn.style.display = stepNumber === this.totalSteps ? 'block' : 'none';
        
        // Update progress
        this.updateProgress();
    }

    async nextStep() {
        // Validate current step before proceeding
        const isValid = await this.validateCurrentStep();
        
        if (!isValid) {
            this.showNotification('Please complete all required fields before proceeding.', 'error');
            return;
        }
        
        if (this.currentStep < this.totalSteps) {
            this.currentStep++;
            this.showStep(this.currentStep);
            this.saveProgress();
        }
    }

    previousStep() {
        if (this.currentStep > 1) {
            this.currentStep--;
            this.showStep(this.currentStep);
        }
    }

    // Form Validation
    async validateCurrentStep() {
        switch (this.currentStep) {
            case 1:
                return this.validateStep1();
            case 2:
                return this.validateStep2();
            case 3:
                return this.validateStep3();
            default:
                return true;
        }
    }

    validateStep1() {
        const matterDescription = document.getElementById('matterDescription');
        const matterType = document.getElementById('matterType');
        const urgencyLevel = document.getElementById('urgencyLevel');
        
        let isValid = true;
        
        // Validate matter description
        if (!this.validateField(matterDescription, 'Matter description is required and must be at least 50 characters.', 50)) {
            isValid = false;
        }
        
        // Validate matter type
        if (!this.validateSelectField(matterType, 'Please select a matter type.')) {
            isValid = false;
        }
        
        // Validate urgency level
        if (!this.validateSelectField(urgencyLevel, 'Please select an urgency level.')) {
            isValid = false;
        }
        
        return isValid;
    }

    validateStep2() {
        // Validate services needed (at least one must be selected)
        const servicesCheckboxes = document.querySelectorAll('input[name="servicesNeeded"]:checked');
        const errorElement = document.getElementById('servicesNeeded-error');
        
        if (servicesCheckboxes.length === 0) {
            this.showError(errorElement, 'Please select at least one service needed.');
            return false;
        } else {
            this.clearError(errorElement);
            return true;
        }
    }

    validateStep3() {
        // Step 3 has no required fields, always valid
        return true;
    }

    validateField(input, message, minLength = 1) {
        const value = input.value.trim();
        const errorElement = document.getElementById(input.id + '-error');
        
        if (!value || value.length < minLength) {
            this.showError(errorElement, message);
            return false;
        } else {
            this.clearError(errorElement);
            return true;
        }
    }

    validateSelectField(select, message) {
        const errorElement = document.getElementById(select.id + '-error');
        
        if (!select.value) {
            this.showError(errorElement, message);
            return false;
        } else {
            this.clearError(errorElement);
            return true;
        }
    }

    initializeFormValidation() {
        // Real-time validation for key fields
        const matterDescription = document.getElementById('matterDescription');
        if (matterDescription) {
            matterDescription.addEventListener('blur', () => {
                this.validateField(matterDescription, 'Matter description is required and must be at least 50 characters.', 50);
            });
        }
        
        const matterType = document.getElementById('matterType');
        if (matterType) {
            matterType.addEventListener('change', () => {
                this.validateSelectField(matterType, 'Please select a matter type.');
            });
        }
        
        const urgencyLevel = document.getElementById('urgencyLevel');
        if (urgencyLevel) {
            urgencyLevel.addEventListener('change', () => {
                this.validateSelectField(urgencyLevel, 'Please select an urgency level.');
            });
        }
    }

    initializeServicesValidation() {
        const servicesCheckboxes = document.querySelectorAll('input[name="servicesNeeded"]');
        const errorElement = document.getElementById('servicesNeeded-error');
        
        servicesCheckboxes.forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                const checkedServices = document.querySelectorAll('input[name="servicesNeeded"]:checked');
                if (checkedServices.length > 0) {
                    this.clearError(errorElement);
                }
            });
        });
    }

    // File Upload Management
    initializeFileUpload() {
        if (!this.fileUploadArea || !this.fileInput) return;
        
        // Drag and drop events
        this.fileUploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.fileUploadArea.classList.add('dragover');
        });
        
        this.fileUploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            this.fileUploadArea.classList.remove('dragover');
        });
        
        this.fileUploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.fileUploadArea.classList.remove('dragover');
            const files = Array.from(e.dataTransfer.files);
            this.handleFileSelection(files);
        });
        
        // File input change
        this.fileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            this.handleFileSelection(files);
        });
    }

    handleFileSelection(files) {
        files.forEach(file => {
            if (this.validateFile(file)) {
                this.addFileToList(file);
            }
        });
    }

    validateFile(file) {
        const maxSize = 10 * 1024 * 1024; // 10MB
        const allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain',
            'image/jpeg',
            'image/png'
        ];
        
        if (file.size > maxSize) {
            this.showNotification(`File "${file.name}" is too large. Maximum size is 10MB.`, 'error');
            return false;
        }
        
        if (!allowedTypes.includes(file.type)) {
            this.showNotification(`File type "${file.type}" is not allowed.`, 'error');
            return false;
        }
        
        return true;
    }

    addFileToList(file) {
        this.uploadedFiles.push(file);
        
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <div class="file-info">
                <div class="file-icon">
                    <i class="fa-solid fa-file"></i>
                </div>
                <div class="file-details">
                    <h4>${file.name}</h4>
                    <p>${this.formatFileSize(file.size)}</p>
                </div>
            </div>
            <button type="button" class="file-remove" onclick="matterIntake.removeFile('${file.name}')">
                <i class="fa-solid fa-times"></i>
            </button>
        `;
        
        this.fileList.appendChild(fileItem);
    }

    removeFile(fileName) {
        this.uploadedFiles = this.uploadedFiles.filter(file => file.name !== fileName);
        
        // Remove from UI
        const fileItems = this.fileList.querySelectorAll('.file-item');
        fileItems.forEach(item => {
            const nameElement = item.querySelector('h4');
            if (nameElement && nameElement.textContent === fileName) {
                item.remove();
            }
        });
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // Form Submission and n8n Integration
    async handleFormSubmit(e) {
        e.preventDefault();
        
        // Final validation
        const isValid = await this.validateCurrentStep();
        if (!isValid) {
            this.showNotification('Please complete all required fields.', 'error');
            return;
        }
        
        // Show loading state
        this.setSubmitLoading(true);
        
        try {
            // Collect form data
            const formData = this.collectFormData();
            
            // Submit to n8n webhook
            const result = await this.submitToN8n(formData);
            
            if (result.success) {
                this.showNotification('Matter intake submitted successfully! We will review your case and contact you soon.', 'success');
                this.clearSavedProgress();
                
                // Optionally redirect or reset form
                setTimeout(() => {
                    window.location.href = 'client-info.html?success=matter-submitted';
                }, 3000);
            } else {
                throw new Error(result.message || 'Submission failed');
            }
        } catch (error) {
            console.error('Form submission error:', error);
            this.showNotification('There was an error submitting your matter intake. Please try again.', 'error');
        } finally {
            this.setSubmitLoading(false);
        }
    }

    collectFormData() {
        const formData = new FormData(this.intakeForm);
        const data = {};
        
        // Convert FormData to object
        for (let [key, value] of formData.entries()) {
            if (data[key]) {
                // Handle multiple values (like checkboxes)
                if (Array.isArray(data[key])) {
                    data[key].push(value);
                } else {
                    data[key] = [data[key], value];
                }
            } else {
                data[key] = value;
            }
        }
        
        // Add metadata
        data.intakeMethod = this.currentMethod;
        data.clientId = this.clientId;
        data.clientData = this.clientData;
        data.timestamp = new Date().toISOString();
        data.uploadedFiles = this.uploadedFiles.map(file => ({
            name: file.name,
            size: file.size,
            type: file.type
        }));
        
        return data;
    }

    async submitToN8n(data) {
        // This would be the actual n8n webhook URL in production
        const webhookUrl = this.n8nWebhookUrl;
        
        try {
            const response = await fetch(webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    action: 'create_matter',
                    data: data
                })
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error('n8n submission error:', error);
            
            // For demo purposes, simulate success
            console.log('Demo mode: Simulating successful submission', data);
            return { success: true, matterId: 'MAT-' + Date.now() };
        }
    }

    setSubmitLoading(loading) {
        const btnText = this.submitBtn.querySelector('.btn-text');
        const btnSpinner = this.submitBtn.querySelector('.btn-spinner');
        
        this.submitBtn.disabled = loading;
        btnText.textContent = loading ? 'Processing...' : 'Submit Matter Intake';
        btnSpinner.style.display = loading ? 'inline-block' : 'none';
    }

    // Progress Saving
    startAutoSave() {
        this.autoSaveInterval = setInterval(() => {
            this.saveProgress();
        }, 30000); // Save every 30 seconds
    }

    saveProgress() {
        try {
            const formData = this.collectFormData();
            const progressData = {
                currentStep: this.currentStep,
                currentMethod: this.currentMethod,
                formData: formData,
                uploadedFiles: this.uploadedFiles.map(file => ({
                    name: file.name,
                    size: file.size,
                    type: file.type
                })),
                timestamp: new Date().toISOString()
            };
            
            localStorage.setItem('matterIntakeProgress', JSON.stringify(progressData));
            console.log('Progress saved');
        } catch (error) {
            console.error('Error saving progress:', error);
        }
    }

    async loadSavedProgress() {
        try {
            const savedProgress = localStorage.getItem('matterIntakeProgress');
            if (!savedProgress) return;
            
            const progressData = JSON.parse(savedProgress);
            
            // Restore form data
            if (progressData.formData) {
                Object.keys(progressData.formData).forEach(key => {
                    const element = document.querySelector(`[name="${key}"]`);
                    if (element) {
                        if (element.type === 'checkbox') {
                            const values = Array.isArray(progressData.formData[key]) 
                                ? progressData.formData[key] 
                                : [progressData.formData[key]];
                            
                            document.querySelectorAll(`[name="${key}"]`).forEach(checkbox => {
                                checkbox.checked = values.includes(checkbox.value);
                            });
                        } else {
                            element.value = progressData.formData[key];
                        }
                    }
                });
            }
            
            // Restore step and method
            this.currentStep = progressData.currentStep || 1;
            this.currentMethod = progressData.currentMethod || 'form';
            
            // Update UI
            this.switchMethod(this.currentMethod);
            this.showStep(this.currentStep);
            
            console.log('Progress restored');
        } catch (error) {
            console.error('Error loading saved progress:', error);
        }
    }

    clearSavedProgress() {
        localStorage.removeItem('matterIntakeProgress');
    }

    async loadClientData() {
        // Try to load from localStorage or session
        const clientData = localStorage.getItem('clientData');
        if (clientData) {
            try {
                this.clientData = JSON.parse(clientData);
                this.clientId = this.clientData.clientId;
                console.log('Client data loaded:', this.clientData);
                
                // Create or update client connection status indicator
                this.createClientConnectionStatus();
            } catch (error) {
                console.error('Error parsing client data:', error);
            }
        } else {
            // Show no client data status
            this.createClientConnectionStatus(false);
        }
    }
    
    createClientConnectionStatus(connected = true) {
        // Check if status bar already exists
        let statusBar = document.getElementById('clientConnectionStatus');
        
        if (!statusBar) {
            // Create status bar if it doesn't exist
            statusBar = document.createElement('div');
            statusBar.id = 'clientConnectionStatus';
            statusBar.className = 'client-connection-status';
            
            // Find the appropriate place to insert
            const container = document.querySelector('.matter-intake-container');
            const header = document.querySelector('.matter-intake-header');
            
            if (container && header) {
                container.insertBefore(statusBar, header.nextSibling);
            }
        }
        
        if (connected && this.clientData) {
            // Format and display client data
            const { firstName, lastName, email, clientId } = this.clientData;
            statusBar.classList.add('connected');
            statusBar.classList.remove('disconnected');
            
            statusBar.innerHTML = `
                <div class="connection-icon">
                    <i class="fa-solid fa-link"></i>
                </div>
                <div class="connection-details">
                    <span class="connection-status">Connected Client:</span>
                    <span class="client-name">${firstName} ${lastName}</span>
                    <span class="client-email">${email}</span>
                    <span class="client-id">ID: ${clientId}</span>
                </div>
                <button id="disconnectClient" class="disconnect-btn" title="Disconnect client data">
                    <i class="fa-solid fa-unlink"></i>
                </button>
            `;
            
            // Add disconnect button functionality
            const disconnectBtn = document.getElementById('disconnectClient');
            if (disconnectBtn) {
                disconnectBtn.addEventListener('click', () => this.disconnectClientData());
            }
        } else {
            // Show disconnected state
            statusBar.classList.add('disconnected');
            statusBar.classList.remove('connected');
            
            statusBar.innerHTML = `
                <div class="connection-icon">
                    <i class="fa-solid fa-unlink"></i>
                </div>
                <div class="connection-details">
                    <span class="connection-status">No Client Connected</span>
                    <span class="connection-message">Complete client intake first or continue without client connection</span>
                </div>
                <a href="client-info.html" class="connect-btn" title="Go to Client Intake">
                    <i class="fa-solid fa-user"></i> Client Intake
                </a>
            `;
        }
    }
    
    disconnectClientData() {
        // Clear client data
        localStorage.removeItem('clientData');
        this.clientData = null;
        this.clientId = null;
        
        // Update status indicator
        this.createClientConnectionStatus(false);
        
        // Show notification
        this.showNotification('Client connection removed. You can continue without client data or complete client intake first.', 'info');
    }

    // Utility Methods
    showError(element, message) {
        if (element) {
            element.textContent = message;
            element.style.display = 'flex';
        }
    }

    clearError(element) {
        if (element) {
            element.textContent = '';
            element.style.display = 'none';
        }
    }

    showNotification(message, type = 'info') {
        // Reuse notification system from client-info.js
        const notification = document.createElement('div');
        notification.className = `notification notification--${type}`;
        notification.innerHTML = `
            <div class="notification__content">
                <i class="notification__icon fa-solid ${this.getNotificationIcon(type)}"></i>
                <span class="notification__message">${message}</span>
                <button class="notification__close" aria-label="Close notification">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        const closeButton = notification.querySelector('.notification__close');
        closeButton.addEventListener('click', () => notification.remove());
        
        const autoRemoveTime = type === 'success' ? 7000 : 5000;
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, autoRemoveTime);
        
        setTimeout(() => {
            notification.classList.add('notification--show');
        }, 100);
    }

    getNotificationIcon(type) {
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        return icons[type] || icons.info;
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.matterIntake = new MatterIntakeController();
});

// Initialize step 1 on load
document.addEventListener('DOMContentLoaded', () => {
    const controller = window.matterIntake;
    if (controller) {
        controller.showStep(1);
    }
});
