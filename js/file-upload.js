/**
 * File Upload Handler for Matter Intake
 * Handles drag-and-drop, file validation, and upload progress
 * Modified: August 6, 2025
 */

class FileUploadHandler {
    constructor() {
        this.maxFileSize = 10 * 1024 * 1024; // 10MB
        this.allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain',
            'image/jpeg',
            'image/png',
            'image/gif'
        ];
        this.uploadedFiles = [];
        this.uploadEndpoint = '/api/upload'; // Configure for your backend
        
        this.init();
    }

    init() {
        this.fileUploadArea = document.getElementById('fileUploadArea');
        this.fileInput = document.getElementById('documentUpload');
        this.fileList = document.getElementById('fileList');
        
        if (this.fileUploadArea && this.fileInput) {
            this.attachEventListeners();
            console.log('File Upload Handler initialized');
        }
    }

    attachEventListeners() {
        // Drag and drop events
        this.fileUploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.fileUploadArea.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.fileUploadArea.addEventListener('drop', (e) => this.handleDrop(e));
        
        // File input change
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        
        // Click to upload
        this.fileUploadArea.addEventListener('click', (e) => {
            if (e.target === this.fileUploadArea || e.target.closest('.file-upload-content')) {
                this.fileInput.click();
            }
        });
    }

    handleDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        this.fileUploadArea.classList.add('dragover');
    }

    handleDragLeave(e) {
        e.preventDefault();
        e.stopPropagation();
        
        // Only remove dragover if we're leaving the upload area entirely
        if (!this.fileUploadArea.contains(e.relatedTarget)) {
            this.fileUploadArea.classList.remove('dragover');
        }
    }

    handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        this.fileUploadArea.classList.remove('dragover');
        
        const files = Array.from(e.dataTransfer.files);
        this.processFiles(files);
    }

    handleFileSelect(e) {
        const files = Array.from(e.target.files);
        this.processFiles(files);
        
        // Clear the input so the same file can be selected again
        e.target.value = '';
    }

    processFiles(files) {
        files.forEach(file => {
            if (this.validateFile(file)) {
                this.addFileToQueue(file);
            }
        });
    }

    validateFile(file) {
        // Check file size
        if (file.size > this.maxFileSize) {
            this.showNotification(
                `File "${file.name}" is too large. Maximum size is ${this.formatFileSize(this.maxFileSize)}.`,
                'error'
            );
            return false;
        }

        // Check file type
        if (!this.allowedTypes.includes(file.type)) {
            this.showNotification(
                `File type "${this.getFileExtension(file.name)}" is not allowed. Allowed types: PDF, DOC, DOCX, TXT, JPG, PNG, GIF.`,
                'error'
            );
            return false;
        }

        // Check for duplicates
        const isDuplicate = this.uploadedFiles.some(existingFile => 
            existingFile.name === file.name && existingFile.size === file.size
        );
        
        if (isDuplicate) {
            this.showNotification(`File "${file.name}" has already been uploaded.`, 'warning');
            return false;
        }

        return true;
    }

    addFileToQueue(file) {
        const fileId = this.generateFileId();
        const fileData = {
            id: fileId,
            file: file,
            name: file.name,
            size: file.size,
            type: file.type,
            status: 'pending',
            progress: 0,
            uploadedUrl: null
        };

        this.uploadedFiles.push(fileData);
        this.renderFileItem(fileData);
        
        // Start upload immediately
        this.uploadFile(fileData);
    }

    renderFileItem(fileData) {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.setAttribute('data-file-id', fileData.id);
        
        fileItem.innerHTML = `
            <div class="file-info">
                <div class="file-icon">
                    <i class="fa-solid ${this.getFileIcon(fileData.type)}"></i>
                </div>
                <div class="file-details">
                    <h4 class="file-name">${fileData.name}</h4>
                    <p class="file-size">${this.formatFileSize(fileData.size)}</p>
                    <div class="file-progress" style="display: none;">
                        <div class="progress-bar-small">
                            <div class="progress-fill-small" style="width: 0%"></div>
                        </div>
                        <span class="progress-text">0%</span>
                    </div>
                </div>
            </div>
            <div class="file-actions">
                <div class="file-status">
                    <i class="fa-solid fa-clock status-icon"></i>
                    <span class="status-text">Pending</span>
                </div>
                <button type="button" class="file-remove" onclick="fileUpload.removeFile('${fileData.id}')">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
        `;
        
        this.fileList.appendChild(fileItem);
    }

    async uploadFile(fileData) {
        const fileItem = document.querySelector(`[data-file-id="${fileData.id}"]`);
        const statusIcon = fileItem.querySelector('.status-icon');
        const statusText = fileItem.querySelector('.status-text');
        const progressDiv = fileItem.querySelector('.file-progress');
        const progressFill = fileItem.querySelector('.progress-fill-small');
        const progressText = fileItem.querySelector('.progress-text');
        
        try {
            // Update status to uploading
            fileData.status = 'uploading';
            statusIcon.className = 'fa-solid fa-spinner fa-spin status-icon';
            statusText.textContent = 'Uploading';
            progressDiv.style.display = 'block';
            
            // Simulate upload progress (replace with actual upload logic)
            await this.simulateUpload(fileData, (progress) => {
                progressFill.style.width = `${progress}%`;
                progressText.textContent = `${progress}%`;
            });
            
            // Update status to completed
            fileData.status = 'completed';
            statusIcon.className = 'fa-solid fa-check-circle status-icon';
            statusText.textContent = 'Uploaded';
            progressDiv.style.display = 'none';
            
            console.log(`File ${fileData.name} uploaded successfully`);
            
        } catch (error) {
            console.error(`Upload failed for ${fileData.name}:`, error);
            
            // Update status to error
            fileData.status = 'error';
            statusIcon.className = 'fa-solid fa-exclamation-circle status-icon';
            statusText.textContent = 'Error';
            progressDiv.style.display = 'none';
            
            this.showNotification(`Upload failed for "${fileData.name}". Please try again.`, 'error');
        }
    }

    async simulateUpload(fileData, progressCallback) {
        // Simulate upload progress
        for (let progress = 0; progress <= 100; progress += 10) {
            await new Promise(resolve => setTimeout(resolve, 100));
            progressCallback(progress);
        }
        
        // In a real implementation, you would upload to your server here
        // const formData = new FormData();
        // formData.append('file', fileData.file);
        // const response = await fetch(this.uploadEndpoint, {
        //     method: 'POST',
        //     body: formData
        // });
        // return response.json();
    }

    removeFile(fileId) {
        // Remove from array
        this.uploadedFiles = this.uploadedFiles.filter(file => file.id !== fileId);
        
        // Remove from UI
        const fileItem = document.querySelector(`[data-file-id="${fileId}"]`);
        if (fileItem) {
            fileItem.remove();
        }
        
        console.log(`File ${fileId} removed`);
    }

    generateFileId() {
        return 'file_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    getFileIcon(fileType) {
        const iconMap = {
            'application/pdf': 'fa-file-pdf',
            'application/msword': 'fa-file-word',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'fa-file-word',
            'text/plain': 'fa-file-text',
            'image/jpeg': 'fa-file-image',
            'image/png': 'fa-file-image',
            'image/gif': 'fa-file-image'
        };
        
        return iconMap[fileType] || 'fa-file';
    }

    getFileExtension(filename) {
        return filename.split('.').pop().toUpperCase();
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    showNotification(message, type = 'info') {
        // Use the same notification system as other components
        if (window.matterIntake && window.matterIntake.showNotification) {
            window.matterIntake.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }

    // Get all uploaded files for form submission
    getUploadedFiles() {
        return this.uploadedFiles.filter(file => file.status === 'completed');
    }

    // Clear all files
    clearAllFiles() {
        this.uploadedFiles = [];
        this.fileList.innerHTML = '';
    }
}

// Initialize file upload handler when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.fileUpload = new FileUploadHandler();
});

// Add CSS for file upload progress
const fileUploadStyles = `
<style>
.file-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem;
    background: #f8fafc;
    border-radius: 0.5rem;
    margin-bottom: 0.5rem;
    border: 1px solid #e2e8f0;
    transition: all 0.2s ease;
}

.file-item:hover {
    background: #f1f5f9;
}

.file-info {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex: 1;
}

.file-icon {
    width: 40px;
    height: 40px;
    background: var(--color-primary);
    border-radius: 0.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-size: 1.2rem;
}

.file-details {
    flex: 1;
}

.file-name {
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--color-dark);
    margin-bottom: 0.25rem;
    word-break: break-word;
}

.file-size {
    font-size: 0.8rem;
    color: var(--color-text-light);
    margin: 0;
}

.file-progress {
    margin-top: 0.5rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.progress-bar-small {
    flex: 1;
    height: 4px;
    background: #e2e8f0;
    border-radius: 2px;
    overflow: hidden;
}

.progress-fill-small {
    height: 100%;
    background: linear-gradient(90deg, var(--color-primary), var(--color-secondary));
    border-radius: 2px;
    transition: width 0.3s ease;
}

.progress-text {
    font-size: 0.7rem;
    color: var(--color-text-light);
    min-width: 30px;
}

.file-actions {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.file-status {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.8rem;
}

.status-icon {
    font-size: 0.9rem;
}

.status-text {
    color: var(--color-text-light);
}

.file-item[data-status="completed"] .status-icon {
    color: #10b981;
}

.file-item[data-status="error"] .status-icon {
    color: #ef4444;
}

.file-item[data-status="uploading"] .status-icon {
    color: var(--color-primary);
}

.file-remove {
    background: none;
    border: none;
    color: #ef4444;
    cursor: pointer;
    padding: 0.5rem;
    border-radius: 0.25rem;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    justify-content: center;
}

.file-remove:hover {
    background: rgba(239, 68, 68, 0.1);
}

@media (max-width: 480px) {
    .file-item {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.75rem;
    }
    
    .file-actions {
        width: 100%;
        justify-content: space-between;
    }
}
</style>
`;

document.head.insertAdjacentHTML('beforeend', fileUploadStyles);
