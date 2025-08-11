// progress-save.js - Progress Tracking and Auto-save System
// Manages persistent storage and recovery of form data

class ProgressSaveManager {
    constructor() {
        this.storageKey = 'matter_intake_progress';
        this.backupKey = 'matter_intake_backup';
        this.sessionKey = 'matter_intake_session';
        this.saveInterval = 30000; // 30 seconds
        this.backupInterval = 60000; // 1 minute
        this.maxBackups = 5;
        this.isDirty = false;
        
        this.init();
    }

    init() {
        // Set up auto-save intervals
        this.startAutoSave();
        this.startBackup();
        
        // Listen for form changes
        this.attachChangeListeners();
        
        // Handle browser/tab close
        this.attachUnloadListener();
        
        // Check for recovery data on load
        this.checkForRecovery();
    }

    attachChangeListeners() {
        // Listen to all form inputs
        const forms = document.querySelectorAll('form');
        forms.forEach(form => {
            form.addEventListener('input', () => {
                this.isDirty = true;
            });
            
            form.addEventListener('change', () => {
                this.isDirty = true;
            });
        });
        
        // Listen to AI chat messages
        document.addEventListener('ai-message-sent', () => {
            this.isDirty = true;
        });
    }

    attachUnloadListener() {
        window.addEventListener('beforeunload', (e) => {
            if (this.isDirty) {
                // Save one last time
                this.saveProgress();
                
                // Show warning if there are unsaved changes
                e.preventDefault();
                e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
            }
        });
    }

    startAutoSave() {
        setInterval(() => {
            if (this.isDirty) {
                this.saveProgress();
            }
        }, this.saveInterval);
    }

    startBackup() {
        setInterval(() => {
            this.createBackup();
        }, this.backupInterval);
    }

    saveProgress() {
        try {
            const progressData = this.collectAllData();
            
            // Save to localStorage
            localStorage.setItem(this.storageKey, JSON.stringify(progressData));
            
            // Save to sessionStorage as well
            sessionStorage.setItem(this.sessionKey, JSON.stringify(progressData));
            
            // Reset dirty flag
            this.isDirty = false;
            
            // Update UI indicator
            this.updateSaveIndicator('saved');
            
            // Send to n8n for cloud backup (optional)
            this.saveToCloud(progressData);
            
            return true;
        } catch (error) {
            console.error('Failed to save progress:', error);
            this.updateSaveIndicator('error');
            return false;
        }
    }

    collectAllData() {
        const data = {
            timestamp: new Date().toISOString(),
            version: '1.0',
            clientId: window.matterIntake?.clientId,
            matterId: window.matterIntake?.matterId,
            clientData: window.matterIntake?.clientData,
            currentMethod: window.matterIntake?.currentMethod,
            formData: {},
            aiChatData: {},
            uploadedFiles: [],
            metadata: {
                userAgent: navigator.userAgent,
                sessionId: this.getSessionId(),
                pageUrl: window.location.href
            }
        };
        
        // Collect form data
        const form = document.getElementById('matterIntakeForm');
        if (form) {
            const formData = new FormData(form);
            for (let [key, value] of formData.entries()) {
                if (data.formData[key]) {
                    // Handle multiple values (checkboxes)
                    if (!Array.isArray(data.formData[key])) {
                        data.formData[key] = [data.formData[key]];
                    }
                    data.formData[key].push(value);
                } else {
                    data.formData[key] = value;
                }
            }
        }
        
        // Collect AI chat data
        if (window.aiChat) {
            data.aiChatData = window.aiChat.getConversationData();
        }
        
        // Collect uploaded files info
        if (window.fileUploadManager) {
            data.uploadedFiles = window.fileUploadManager.getAllFiles().map(file => ({
                id: file.id,
                name: file.name,
                size: file.size,
                type: file.type,
                status: file.status,
                uploadedAt: file.uploadedAt
            }));
        }
        
        return data;
    }

    async saveToCloud(data) {
        try {
            // Send to n8n for cloud backup
            const response = await fetch('YOUR_N8N_SAVE_WEBHOOK_URL', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    action: 'save_progress',
                    data: data
                })
            });
            
            if (!response.ok) {
                throw new Error('Cloud save failed');
            }
            
        } catch (error) {
            // Silent fail - local storage is primary
            console.log('Cloud save failed, using local storage only');
        }
    }

    createBackup() {
        try {
            // Get current backups
            const backups = this.getBackups();
            
            // Add new backup
            const backupData = this.collectAllData();
            backups.unshift({
                id: Date.now(),
                data: backupData
            });
            
            // Keep only the latest backups
            if (backups.length > this.maxBackups) {
                backups.length = this.maxBackups;
            }
            
            // Save backups
            localStorage.setItem(this.backupKey, JSON.stringify(backups));
            
        } catch (error) {
            console.error('Failed to create backup:', error);
        }
    }

    getBackups() {
        try {
            const backupsStr = localStorage.getItem(this.backupKey);
            return backupsStr ? JSON.parse(backupsStr) : [];
        } catch (error) {
            return [];
        }
    }

    checkForRecovery() {
        try {
            // Check for saved progress
            const savedProgress = localStorage.getItem(this.storageKey);
            
            if (savedProgress) {
                const data = JSON.parse(savedProgress);
                
                // Check if data is recent (within 7 days)
                const savedDate = new Date(data.timestamp);
                const daysSince = (Date.now() - savedDate.getTime()) / (1000 * 60 * 60 * 24);
                
                if (daysSince < 7) {
                    // Offer to restore
                    this.offerRecovery(data);
                } else {
                    // Clear old data
                    this.clearSavedProgress();
                }
            }
        } catch (error) {
            console.error('Error checking for recovery:', error);
        }
    }

    offerRecovery(data) {
        // Create recovery notification
        const notification = document.createElement('div');
        notification.className = 'recovery-notification';
        notification.innerHTML = `
            <div class="recovery-content">
                <i class="fa-solid fa-history"></i>
                <div class="recovery-text">
                    <strong>Previous session found</strong>
                    <p>Would you like to restore your progress from ${this.formatDate(data.timestamp)}?</p>
                </div>
                <div class="recovery-actions">
                    <button class="btn btn--small btn--primary" onclick="window.progressSaveManager.restoreProgress()">
                        Restore
                    </button>
                    <button class="btn btn--small btn--outline" onclick="window.progressSaveManager.discardProgress()">
                        Start Fresh
                    </button>
                </div>
            </div>
        `;
        
        // Add to page
        document.body.appendChild(notification);
        
        // Show with animation
        setTimeout(() => notification.classList.add('show'), 100);
    }

    restoreProgress() {
        try {
            const savedProgress = localStorage.getItem(this.storageKey);
            if (savedProgress) {
                const data = JSON.parse(savedProgress);
                
                // Restore form data
                if (data.formData) {
                    this.restoreFormData(data.formData);
                }
                
                // Restore AI chat
                if (data.aiChatData && window.aiChat) {
                    // Restore conversation
                    if (data.aiChatData.conversation) {
                        data.aiChatData.conversation.forEach(msg => {
                            window.aiChat.addMessage(msg.content, msg.role === 'user' ? 'user' : 'bot');
                        });
                    }
                    
                    // Restore extracted data
                    if (data.aiChatData.extractedData) {
                        window.aiChat.extractedData = data.aiChatData.extractedData;
                    }
                }
                
                // Restore method selection
                if (data.currentMethod && window.matterIntake) {
                    window.matterIntake.selectMethod(data.currentMethod);
                }
                
                // Show success message
                this.showNotification('Progress restored successfully', 'success');
            }
        } catch (error) {
            console.error('Error restoring progress:', error);
            this.showNotification('Failed to restore progress', 'error');
        }
        
        // Remove notification
        this.removeRecoveryNotification();
    }

    restoreFormData(formData) {
        const form = document.getElementById('matterIntakeForm');
        if (!form) return;
        
        Object.keys(formData).forEach(key => {
            const element = form.querySelector(`[name="${key}"]`);
            
            if (element) {
                if (element.type === 'checkbox') {
                    const values = Array.isArray(formData[key]) ? formData[key] : [formData[key]];
                    const checkboxes = form.querySelectorAll(`[name="${key}"]`);
                    checkboxes.forEach(cb => {
                        cb.checked = values.includes(cb.value);
                    });
                } else {
                    element.value = formData[key];
                    
                    // Trigger input event
                    element.dispatchEvent(new Event('input'));
                }
            }
        });
    }

    discardProgress() {
        this.clearSavedProgress();
        this.removeRecoveryNotification();
        this.showNotification('Starting fresh intake', 'info');
    }

    clearSavedProgress() {
        localStorage.removeItem(this.storageKey);
        sessionStorage.removeItem(this.sessionKey);
    }

    removeRecoveryNotification() {
        const notification = document.querySelector('.recovery-notification');
        if (notification) {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }
    }

    getSessionId() {
        let sessionId = sessionStorage.getItem('session_id');
        if (!sessionId) {
            sessionId = 'SESSION-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
            sessionStorage.setItem('session_id', sessionId);
        }
        return sessionId;
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (diffMins < 1) return 'just now';
        if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        
        return date.toLocaleDateString();
    }

    updateSaveIndicator(status) {
        if (window.matterIntake) {
            window.matterIntake.updateSaveStatus(status);
        }
    }

    showNotification(message, type) {
        if (window.matterIntake) {
            window.matterIntake.showNotification(message, type);
        }
    }

    exportData() {
        // Export all saved data as JSON file
        const data = this.collectAllData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `matter_intake_${data.clientId}_${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    importData(file) {
        // Import previously exported data
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                this.restoreFromImport(data);
            } catch (error) {
                console.error('Invalid import file:', error);
                this.showNotification('Invalid import file', 'error');
            }
        };
        reader.readAsText(file);
    }

    restoreFromImport(data) {
        // Save imported data
        localStorage.setItem(this.storageKey, JSON.stringify(data));
        
        // Restore the data
        this.restoreProgress();
        
        this.showNotification('Data imported successfully', 'success');
    }
}

// Initialize progress save manager
document.addEventListener('DOMContentLoaded', () => {
    window.progressSaveManager = new ProgressSaveManager();
});

// Add recovery notification styles
const style = document.createElement('style');
style.textContent = `
    .recovery-notification {
        position: fixed;
        top: 20px;
        right: 20px;
        background: white;
        border-radius: 12px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
        padding: 1.5rem;
        max-width: 400px;
        z-index: 10000;
        transform: translateX(450px);
        transition: transform 0.3s ease;
    }
    
    .recovery-notification.show {
        transform: translateX(0);
    }
    
    .recovery-content {
        display: flex;
        align-items: start;
        gap: 1rem;
    }
    
    .recovery-content i {
        font-size: 1.5rem;
        color: #3b82f6;
        margin-top: 0.25rem;
    }
    
    .recovery-text {
        flex: 1;
    }
    
    .recovery-text strong {
        display: block;
        margin-bottom: 0.25rem;
        color: #1e293b;
    }
    
    .recovery-text p {
        margin: 0;
        color: #64748b;
        font-size: 0.875rem;
    }
    
    .recovery-actions {
        display: flex;
        gap: 0.5rem;
        margin-top: 1rem;
    }
    
    .notification {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        padding: 1rem 1.25rem;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        max-width: 350px;
        z-index: 9999;
        transform: translateY(100px);
        opacity: 0;
        transition: all 0.3s ease;
    }
    
    .notification.show {
        transform: translateY(0);
        opacity: 1;
    }
    
    .notification--success {
        border-left: 4px solid #10b981;
    }
    
    .notification--error {
        border-left: 4px solid #ef4444;
    }
    
    .notification--info {
        border-left: 4px solid #3b82f6;
    }
    
    .notification i {
        font-size: 1.25rem;
    }
    
    .notification--success i {
        color: #10b981;
    }
    
    .notification--error i {
        color: #ef4444;
    }
    
    .notification--info i {
        color: #3b82f6;
    }
    
    .typing-dots {
        display: flex;
        gap: 4px;
        padding: 0.5rem;
    }
    
    .typing-dots span {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #94a3b8;
        animation: typing 1.4s infinite;
    }
    
    .typing-dots span:nth-child(2) {
        animation-delay: 0.2s;
    }
    
    .typing-dots span:nth-child(3) {
        animation-delay: 0.4s;
    }
    
    @keyframes typing {
        0%, 60%, 100% {
            transform: translateY(0);
        }
        30% {
            transform: translateY(-10px);
        }
    }
    
    .highlight-section {
        animation: highlight 1s ease;
    }
    
    @keyframes highlight {
        0%, 100% {
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        50% {
            box-shadow: 0 0 20px rgba(59, 130, 246, 0.4);
        }
    }
    
    .quick-action-btn {
        display: inline-block;
        margin-top: 0.5rem;
        padding: 0.5rem 1rem;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border: none;
        border-radius: 6px;
        font-size: 0.875rem;
        cursor: pointer;
        transition: all 0.2s ease;
    }
    
    .quick-action-btn:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
    }
`;
document.head.appendChild(style);