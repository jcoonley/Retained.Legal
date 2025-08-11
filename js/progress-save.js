/**
 * Progress Save Handler for Matter Intake
 * Handles auto-save, progress restoration, and data persistence
 * Modified: August 6, 2025
 */

class ProgressSaveHandler {
    constructor() {
        this.saveKey = 'matterIntakeProgress';
        this.autoSaveInterval = null;
        this.saveIntervalMs = 30000; // 30 seconds
        this.debounceTimeout = null;
        this.debounceMs = 2000; // 2 seconds
        
        this.init();
    }

    init() {
        this.startAutoSave();
        this.attachFormListeners();
        console.log('Progress Save Handler initialized');
    }

    startAutoSave() {
        // Auto-save every 30 seconds
        this.autoSaveInterval = setInterval(() => {
            this.saveProgress();
        }, this.saveIntervalMs);
        
        // Save when page is about to unload
        window.addEventListener('beforeunload', () => {
            this.saveProgress();
        });
        
        // Save when page visibility changes (user switches tabs)
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                this.saveProgress();
            }
        });
    }

    attachFormListeners() {
        // Debounced save on form changes
        const form = document.getElementById('matterIntakeForm');
        if (form) {
            form.addEventListener('input', () => this.debouncedSave());
            form.addEventListener('change', () => this.debouncedSave());
        }
        
        // Save on step changes
        const nextBtn = document.getElementById('nextStep');
        const prevBtn = document.getElementById('prevStep');
        
        if (nextBtn) {
            nextBtn.addEventListener('click', () => this.saveProgress());
        }
        
        if (prevBtn) {
            prevBtn.addEventListener('click', () => this.saveProgress());
        }
        
        // Save on method switch
        const formMethodBtn = document.getElementById('formMethod');
        const aiMethodBtn = document.getElementById('aiMethod');
        
        if (formMethodBtn) {
            formMethodBtn.addEventListener('click', () => this.saveProgress());
        }
        
        if (aiMethodBtn) {
            aiMethodBtn.addEventListener('click', () => this.saveProgress());
        }
    }

    debouncedSave() {
        // Clear existing timeout
        if (this.debounceTimeout) {
            clearTimeout(this.debounceTimeout);
        }
        
        // Set new timeout
        this.debounceTimeout = setTimeout(() => {
            this.saveProgress();
        }, this.debounceMs);
    }

    saveProgress() {
        try {
            const progressData = this.collectProgressData();
            
            // Only save if there's meaningful data
            if (this.hasSignificantProgress(progressData)) {
                localStorage.setItem(this.saveKey, JSON.stringify(progressData));
                this.showSaveIndicator();
                console.log('Progress saved:', new Date().toLocaleTimeString());
            }
        } catch (error) {
            console.error('Error saving progress:', error);
        }
    }

    collectProgressData() {
        const matterIntake = window.matterIntake;
        const fileUpload = window.fileUpload;
        const aiChat = window.aiChat;
        
        const data = {
            timestamp: new Date().toISOString(),
            version: '1.0'
        };
        
        // Current method and step
        if (matterIntake) {
            data.currentMethod = matterIntake.currentMethod;
            data.currentStep = matterIntake.currentStep;
        }
        
        // Form data
        const form = document.getElementById('matterIntakeForm');
        if (form) {
            data.formData = this.serializeForm(form);
        }
        
        // Uploaded files
        if (fileUpload && fileUpload.uploadedFiles) {
            data.uploadedFiles = fileUpload.uploadedFiles.map(file => ({
                id: file.id,
                name: file.name,
                size: file.size,
                type: file.type,
                status: file.status
            }));
        }
        
        // AI chat data
        if (aiChat) {
            data.aiChatData = {
                conversationContext: aiChat.conversationContext,
                extractedData: aiChat.extractedData,
                conversationHistory: aiChat.conversationHistory.slice(-10) // Keep last 10 messages
            };
        }
        
        return data;
    }

    serializeForm(form) {
        const formData = new FormData(form);
        const data = {};
        
        // Handle regular form fields
        for (let [key, value] of formData.entries()) {
            if (data[key]) {
                // Handle multiple values (checkboxes)
                if (Array.isArray(data[key])) {
                    data[key].push(value);
                } else {
                    data[key] = [data[key], value];
                }
            } else {
                data[key] = value;
            }
        }
        
        // Handle unchecked checkboxes
        const checkboxes = form.querySelectorAll('input[type="checkbox"]');
        const checkedNames = new Set();
        
        checkboxes.forEach(checkbox => {
            if (checkbox.checked) {
                checkedNames.add(checkbox.name);
            }
        });
        
        // Group checkboxes by name
        const checkboxGroups = {};
        checkboxes.forEach(checkbox => {
            if (!checkboxGroups[checkbox.name]) {
                checkboxGroups[checkbox.name] = [];
            }
            checkboxGroups[checkbox.name].push({
                value: checkbox.value,
                checked: checkbox.checked
            });
        });
        
        // Store checkbox states
        Object.keys(checkboxGroups).forEach(name => {
            data[`${name}_states`] = checkboxGroups[name];
        });
        
        return data;
    }

    hasSignificantProgress(data) {
        // Check if there's meaningful progress to save
        if (!data.formData) return false;
        
        const significantFields = [
            'matterDescription',
            'matterType',
            'urgencyLevel',
            'servicesNeeded',
            'strategy',
            'budgetRange'
        ];
        
        return significantFields.some(field => {
            const value = data.formData[field];
            return value && value.toString().trim().length > 0;
        });
    }

    async loadProgress() {
        try {
            const savedData = localStorage.getItem(this.saveKey);
            if (!savedData) {
                console.log('No saved progress found');
                return null;
            }
            
            const progressData = JSON.parse(savedData);
            
            // Check if data is recent (within 7 days)
            const saveDate = new Date(progressData.timestamp);
            const daysSinceLastSave = (Date.now() - saveDate.getTime()) / (1000 * 60 * 60 * 24);
            
            if (daysSinceLastSave > 7) {
                console.log('Saved progress is too old, clearing...');
                this.clearProgress();
                return null;
            }
            
            console.log('Loading saved progress from:', saveDate.toLocaleString());
            return progressData;
            
        } catch (error) {
            console.error('Error loading progress:', error);
            this.clearProgress(); // Clear corrupted data
            return null;
        }
    }

    async restoreProgress(progressData) {
        if (!progressData) return;
        
        try {
            // Restore form data
            if (progressData.formData) {
                await this.restoreFormData(progressData.formData);
            }
            
            // Restore method and step
            const matterIntake = window.matterIntake;
            if (matterIntake && progressData.currentMethod) {
                matterIntake.currentMethod = progressData.currentMethod;
                matterIntake.switchMethod(progressData.currentMethod);
                
                if (progressData.currentStep) {
                    matterIntake.currentStep = progressData.currentStep;
                    matterIntake.showStep(progressData.currentStep);
                }
            }
            
            // Restore AI chat data
            if (progressData.aiChatData && window.aiChat) {
                const aiChat = window.aiChat;
                aiChat.conversationContext = progressData.aiChatData.conversationContext || 'initial';
                aiChat.extractedData = progressData.aiChatData.extractedData || {};
                
                // Restore conversation history
                if (progressData.aiChatData.conversationHistory) {
                    progressData.aiChatData.conversationHistory.forEach(msg => {
                        if (msg.sender !== 'ai' || aiChat.conversationHistory.length === 0) {
                            aiChat.addMessage(msg.content, msg.sender);
                        }
                    });
                }
            }
            
            // Show restoration notification
            this.showRestoreNotification();
            
            console.log('Progress restored successfully');
            
        } catch (error) {
            console.error('Error restoring progress:', error);
        }
    }

    async restoreFormData(formData) {
        const form = document.getElementById('matterIntakeForm');
        if (!form) return;
        
        // Restore regular form fields
        Object.keys(formData).forEach(key => {
            if (key.endsWith('_states')) return; // Skip checkbox state data
            
            const elements = form.querySelectorAll(`[name="${key}"]`);
            const value = formData[key];
            
            elements.forEach(element => {
                if (element.type === 'checkbox') {
                    // Handle checkboxes separately using state data
                    return;
                } else if (element.type === 'radio') {
                    element.checked = element.value === value;
                } else {
                    element.value = Array.isArray(value) ? value[0] : value;
                }
            });
        });
        
        // Restore checkbox states
        Object.keys(formData).forEach(key => {
            if (key.endsWith('_states')) {
                const fieldName = key.replace('_states', '');
                const states = formData[key];
                
                if (Array.isArray(states)) {
                    states.forEach(state => {
                        const checkbox = form.querySelector(`[name="${fieldName}"][value="${state.value}"]`);
                        if (checkbox) {
                            checkbox.checked = state.checked;
                        }
                    });
                }
            }
        });
        
        // Trigger change events to update UI
        const event = new Event('change', { bubbles: true });
        form.querySelectorAll('input, select, textarea').forEach(element => {
            element.dispatchEvent(event);
        });
    }

    clearProgress() {
        localStorage.removeItem(this.saveKey);
        console.log('Progress cleared');
    }

    showSaveIndicator() {
        // Create or update save indicator
        let indicator = document.getElementById('saveIndicator');
        
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'saveIndicator';
            indicator.className = 'save-indicator';
            indicator.innerHTML = '<i class="fa-solid fa-check"></i> Saved';
            document.body.appendChild(indicator);
        }
        
        // Show indicator
        indicator.classList.add('show');
        
        // Hide after 2 seconds
        setTimeout(() => {
            indicator.classList.remove('show');
        }, 2000);
    }

    showRestoreNotification() {
        if (window.matterIntake && window.matterIntake.showNotification) {
            window.matterIntake.showNotification(
                'Your previous progress has been restored. You can continue where you left off.',
                'info'
            );
        }
    }

    // Public methods for manual control
    manualSave() {
        this.saveProgress();
        if (window.matterIntake && window.matterIntake.showNotification) {
            window.matterIntake.showNotification('Progress saved successfully.', 'success');
        }
    }

    manualClear() {
        this.clearProgress();
        if (window.matterIntake && window.matterIntake.showNotification) {
            window.matterIntake.showNotification('Progress cleared.', 'info');
        }
        
        // Reload page to start fresh
        setTimeout(() => {
            window.location.reload();
        }, 1000);
    }

    stopAutoSave() {
        if (this.autoSaveInterval) {
            clearInterval(this.autoSaveInterval);
            this.autoSaveInterval = null;
        }
        
        if (this.debounceTimeout) {
            clearTimeout(this.debounceTimeout);
            this.debounceTimeout = null;
        }
    }
}

// Initialize progress save handler when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    window.progressSave = new ProgressSaveHandler();
    
    // Load and restore progress after a short delay to ensure other components are ready
    setTimeout(async () => {
        const progressData = await window.progressSave.loadProgress();
        if (progressData) {
            await window.progressSave.restoreProgress(progressData);
        }
    }, 1000);
});

// Add CSS for save indicator
const progressSaveStyles = `
<style>
.save-indicator {
    position: fixed;
    top: 20px;
    right: 20px;
    background: #10b981;
    color: white;
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    font-size: 0.9rem;
    font-weight: 500;
    box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
    transform: translateY(-100px);
    opacity: 0;
    transition: all 0.3s ease;
    z-index: 1001;
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.save-indicator.show {
    transform: translateY(0);
    opacity: 1;
}

.save-indicator i {
    font-size: 0.8rem;
}

@media (max-width: 480px) {
    .save-indicator {
        top: 10px;
        right: 10px;
        left: 10px;
        text-align: center;
        justify-content: center;
    }
}
</style>
`;

document.head.insertAdjacentHTML('beforeend', progressSaveStyles);
