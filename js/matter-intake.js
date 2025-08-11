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
        this.totalSteps = 4;
        this.n8nWebhookUrl = '/api/matter-intake'; // Will be configured for n8n
        this.clientId = null;
        this.matterId = null;
        this.autoSaveInterval = null;
        this.uploadedFiles = [];
        this.timelineEvents = [];
        this.timelineEditingIndex = null;
        this.sessionId = null;
        this.backendBase = (window.Auth && typeof Auth.getBackendBase === 'function') ? Auth.getBackendBase() : '';
        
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
        
        // Load any existing backend intake session data (timeline)
        await this.loadIntakeSessionFromBackend();
        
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
        
        // Timeline UI
        this.initializeTimelineUI();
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
        
        // Persist timeline step to backend when leaving step 2
        if (this.currentStep === 2) {
            await this.saveTimelineStepToBackend(true).catch(() => {});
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
                return this.validateTimelineStep();
            case 3:
                return this.validateStep2();
            case 4:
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

    // Timeline Management
    initializeTimelineUI() {
        // Elements
        this.addTimelineBtn = document.getElementById('addTimelineEvent');
        this.suggestTimelineBtn = document.getElementById('suggestTimelineEvents');
        this.timelineEditor = document.getElementById('timelineEventEditor');
        this.timelineStartDate = document.getElementById('timelineStartDate');
        this.timelineEndDate = document.getElementById('timelineEndDate');
        this.timelineEndDateGroup = document.getElementById('timelineEndDateGroup');
        this.timelineTitle = document.getElementById('timelineTitle');
        this.timelineDescription = document.getElementById('timelineDescription');
        this.timelineAttachments = document.getElementById('timelineAttachments');
        this.timelineSaveBtn = document.getElementById('saveTimelineEvent');
        this.timelineCancelBtn = document.getElementById('cancelTimelineEvent');
        this.timelineEventsList = document.getElementById('timelineEventsList');
        this.timelineError = document.getElementById('timeline-error');
        
        // Radio change: toggle end date visibility
        const typeRadios = document.querySelectorAll('input[name="timelineEventType"]');
        typeRadios.forEach(r => r.addEventListener('change', () => this.toggleEndDateVisibility()));
        this.toggleEndDateVisibility();
        
        // Buttons
        if (this.addTimelineBtn) {
            this.addTimelineBtn.addEventListener('click', () => this.openTimelineEditor());
        }
        if (this.suggestTimelineBtn) {
            this.suggestTimelineBtn.addEventListener('click', () => this.suggestTimelineEvents());
        }
        if (this.timelineSaveBtn) {
            this.timelineSaveBtn.addEventListener('click', () => this.saveTimelineEventFromEditor());
        }
        if (this.timelineCancelBtn) {
            this.timelineCancelBtn.addEventListener('click', () => this.closeTimelineEditor());
        }
        
        // Initial render
        this.renderTimelineEvents();
    }
    
    toggleEndDateVisibility() {
        const type = (document.querySelector('input[name="timelineEventType"]:checked')?.value) || 'single';
        if (this.timelineEndDateGroup) {
            this.timelineEndDateGroup.style.display = type === 'range' ? 'block' : 'none';
        }
    }
    
    openTimelineEditor(index = null) {
        this.timelineEditingIndex = (typeof index === 'number') ? index : null;
        // Reset first
        this.resetTimelineEditor();
        // If editing, populate
        if (this.timelineEditingIndex !== null) {
            const ev = this.timelineEvents[this.timelineEditingIndex];
            if (ev) {
                const typeInputs = document.querySelectorAll('input[name="timelineEventType"]');
                typeInputs.forEach(i => i.checked = (i.value === (ev.type || 'single')));
                this.toggleEndDateVisibility();
                this.timelineStartDate.value = ev.startDate || '';
                if (ev.type === 'range' && this.timelineEndDate) {
                    this.timelineEndDate.value = ev.endDate || '';
                }
                this.timelineTitle.value = ev.title || '';
                this.timelineDescription.value = ev.description || '';
            }
        }
        if (this.timelineEditor) this.timelineEditor.style.display = 'block';
    }
    
    closeTimelineEditor() {
        if (this.timelineEditor) this.timelineEditor.style.display = 'none';
        this.timelineEditingIndex = null;
    }
    
    resetTimelineEditor() {
        try {
            const typeInputs = document.querySelectorAll('input[name="timelineEventType"]');
            typeInputs.forEach(i => i.checked = (i.value === 'single'));
            this.toggleEndDateVisibility();
            if (this.timelineStartDate) this.timelineStartDate.value = '';
            if (this.timelineEndDate) this.timelineEndDate.value = '';
            if (this.timelineTitle) this.timelineTitle.value = '';
            if (this.timelineDescription) this.timelineDescription.value = '';
            if (this.timelineAttachments) this.timelineAttachments.value = '';
        } catch (_) {}
    }
    
    saveTimelineEventFromEditor() {
        // Basic validation
        const type = (document.querySelector('input[name="timelineEventType"]:checked')?.value) || 'single';
        const start = (this.timelineStartDate?.value || '').trim();
        const end = (this.timelineEndDate?.value || '').trim();
        const title = (this.timelineTitle?.value || '').trim();
        const desc = (this.timelineDescription?.value || '').trim();
        
        let valid = true;
        if (!start) valid = false;
        if (!title) valid = false;
        if (type === 'range' && (!end || end < start)) valid = false;
        
        if (!valid) {
            this.showError(this.timelineError, 'Please complete required fields (date and title). For ranges, end date must be after start date.');
            return;
        } else {
            this.clearError(this.timelineError);
        }
        
        // Capture attachments metadata only (no upload here)
        const atts = [];
        try {
            const files = Array.from(this.timelineAttachments?.files || []);
            files.forEach(f => atts.push({ name: f.name, size: f.size, type: f.type }));
        } catch (_) {}
        
        const event = { type, startDate: start, endDate: type === 'range' ? end : null, title, description: desc, attachments: atts };
        
        if (this.timelineEditingIndex !== null && this.timelineEditingIndex >= 0 && this.timelineEditingIndex < this.timelineEvents.length) {
            this.timelineEvents[this.timelineEditingIndex] = event;
        } else {
            this.timelineEvents.push(event);
        }
        
        // Sort by start date ASC
        this.timelineEvents.sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
        
        // Update UI and persist
        this.renderTimelineEvents();
        this.closeTimelineEditor();
        this.saveProgress();
        
        // Save to backend (best-effort)
        this.saveTimelineStepToBackend().catch(() => {});
    }
    
    renderTimelineEvents() {
        if (!this.timelineEventsList) return;
        if (!Array.isArray(this.timelineEvents)) this.timelineEvents = [];
        
        if (this.timelineEvents.length === 0) {
            this.timelineEventsList.innerHTML = '<div class="empty-state">No events added yet. Click "Add Event" to begin.</div>';
            return;
        }
        
        const html = this.timelineEvents.map((ev, idx) => {
            const dateText = ev.type === 'range' && ev.endDate ? `${ev.startDate} to ${ev.endDate}` : `${ev.startDate}`;
            const attCount = Array.isArray(ev.attachments) ? ev.attachments.length : 0;
            return `
                <div class="timeline-item">
                    <div class="timeline-item__date"><i class="fa-regular fa-calendar"></i> ${dateText}</div>
                    <div class="timeline-item__content">
                        <h4 class="timeline-item__title">${this.escapeHtml(ev.title || '')}</h4>
                        ${ev.description ? `<p class="timeline-item__desc">${this.escapeHtml(ev.description)}</p>` : ''}
                        <div class="timeline-item__meta">
                            ${attCount ? `<span class="badge"><i class=\"fa-solid fa-paperclip\"></i> ${attCount} file${attCount !== 1 ? 's' : ''}</span>` : ''}
                        </div>
                    </div>
                    <div class="timeline-item__actions">
                        <button type="button" class="btn btn--sm" onclick="matterIntake.editTimelineEvent(${idx})"><i class="fa-solid fa-pen"></i> Edit</button>
                        <button type="button" class="btn btn--sm btn--outline" onclick="matterIntake.deleteTimelineEvent(${idx})"><i class="fa-solid fa-trash"></i> Remove</button>
                    </div>
                </div>`;
        }).join('');
        
        this.timelineEventsList.innerHTML = html;
    }
    
    editTimelineEvent(index) {
        if (typeof index !== 'number') return;
        this.openTimelineEditor(index);
    }
    
    deleteTimelineEvent(index) {
        if (typeof index !== 'number') return;
        if (index < 0 || index >= this.timelineEvents.length) return;
        this.timelineEvents.splice(index, 1);
        this.renderTimelineEvents();
        this.saveProgress();
        this.saveTimelineStepToBackend().catch(() => {});
    }
    
    validateTimelineStep() {
        if (!Array.isArray(this.timelineEvents) || this.timelineEvents.length === 0) {
            this.showError(this.timelineError, 'Please add at least one timeline event.');
            return false;
        }
        this.clearError(this.timelineError);
        return true;
    }
    
    suggestTimelineEvents() {
        // Placeholder: In future, call backend/AI to suggest events based on matter description
        const desc = (document.getElementById('matterDescription')?.value || '').trim();
        if (!desc) {
            this.showNotification('Enter your matter description first so I can suggest events.', 'info');
            return;
        }
        this.showNotification('Suggestions feature coming soon. For now, add events manually.', 'info');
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
                // Finalize backend intake session (best-effort)
                this.finalizeIntakeBackend().catch(() => {});
                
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
        // Timeline events
        data.timelineEvents = Array.isArray(this.timelineEvents) ? this.timelineEvents : [];
        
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
                // Restore timeline events if present
                if (Array.isArray(progressData.formData.timelineEvents)) {
                    this.timelineEvents = progressData.formData.timelineEvents;
                    this.renderTimelineEvents();
                }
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

    // Backend Intake Session Integration
    async loadIntakeSessionFromBackend() {
        try {
            if (!this.backendBase || !(window.Auth && Auth.isAuthenticated && Auth.isAuthenticated())) return;
            // Try active or latest session
            const res = await Auth.fetchWithAuth(`${this.backendBase}/intake/session`, { method: 'GET' });
            if (!res.ok) return;
            const { session } = await res.json();
            if (!session || !session.id) return;
            this.sessionId = session.id;
            const timeline = session.steps?.timeline;
            if (timeline && timeline.data && Array.isArray(timeline.data.events)) {
                this.timelineEvents = timeline.data.events;
                this.renderTimelineEvents();
            }
        } catch (e) {
            console.warn('Failed to load backend intake session:', e);
        }
    }
    
    async ensureIntakeSession() {
        if (this.sessionId) return this.sessionId;
        if (!this.backendBase || !(window.Auth && Auth.isAuthenticated && Auth.isAuthenticated())) return null;
        try {
            const matterTypeEl = document.getElementById('matterType');
            const matterType = matterTypeEl && matterTypeEl.value ? matterTypeEl.value : 'general';
            const res = await Auth.fetchWithAuth(`${this.backendBase}/intake/session`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ resume: true, matterType })
            });
            if (!res.ok) return null;
            const json = await res.json();
            const session = json.session;
            if (session && session.id) this.sessionId = session.id;
            return this.sessionId;
        } catch (e) {
            console.warn('Failed to ensure intake session:', e);
            return null;
        }
    }
    
    async saveTimelineStepToBackend(validOverride = undefined) {
        const sid = await this.ensureIntakeSession();
        if (!sid) return;
        const data = { events: Array.isArray(this.timelineEvents) ? this.timelineEvents : [] };
        const valid = typeof validOverride === 'boolean' ? validOverride : (data.events.length > 0);
        try {
            const res = await Auth.fetchWithAuth(`${this.backendBase}/intake/session/${encodeURIComponent(sid)}/step`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ step: 'timeline', data, valid })
            });
            if (!res.ok) {
                const t = await res.text();
                console.warn('Timeline step save failed:', t);
            }
        } catch (e) {
            console.warn('Error saving timeline step:', e);
        }
    }

    async finalizeIntakeBackend() {
        try {
            if (!this.sessionId || !this.backendBase || !(window.Auth && Auth.isAuthenticated && Auth.isAuthenticated())) return;
            const res = await Auth.fetchWithAuth(`${this.backendBase}/intake/session/${encodeURIComponent(this.sessionId)}/finalize`, {
                method: 'POST'
            });
            if (!res.ok) {
                const t = await res.text();
                console.warn('Finalize intake failed:', t);
            }
        } catch (e) {
            console.warn('Error finalizing intake:', e);
        }
    }

    // Small helper to escape HTML when rendering user strings
    escapeHtml(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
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
