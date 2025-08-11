// file-upload.js - Document Upload Handler
// Manages file uploads, validation, and n8n integration for documents

class FileUploadManager {
    constructor() {
        this.uploadedFiles = [];
        this.maxFileSize = 10 * 1024 * 1024; // 10MB
        this.allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain',
            'image/jpeg',
            'image/png'
        ];
        this.n8nUploadUrl = 'YOUR_N8N_UPLOAD_WEBHOOK_URL'; // Replace with your n8n webhook
        
        this.init();
    }

    init() {
        this.dropzone = document.getElementById('fileDropzone');
        this.fileInput = document.getElementById('fileInput');
        this.browseBtn = document.getElementById('browseFiles');
        this.uploadedFilesList = document.getElementById('uploadedFiles');
        
        this.attachEventListeners();
    }

    attachEventListeners() {
        // Browse button
        this.browseBtn?.addEventListener('click', () => {
            this.fileInput.click();
        });

        // File input change
        this.fileInput?.addEventListener('change', (e) => {
            this.handleFiles(e.target.files);
        });

        // Drag and drop events
        if (this.dropzone) {
            this.dropzone.addEventListener('dragover', (e) => {
                e.preventDefault();
                this.dropzone.classList.add('dragover');
            });

            this.dropzone.addEventListener('dragleave', () => {
                this.dropzone.classList.remove('dragover');
            });

            this.dropzone.addEventListener('drop', (e) => {
                e.preventDefault();
                this.dropzone.classList.remove('dragover');
                this.handleFiles(e.dataTransfer.files);
            });
        }
    }

    handleFiles(files) {
        const fileArray = Array.from(files);
        
        fileArray.forEach(file => {
            // Validate file
            const validation = this.validateFile(file);
            
            if (validation.valid) {
                this.uploadFile(file);
            } else {
                this.showError(validation.error);
            }
        });
    }

    validateFile(file) {
        // Check file size
        if (file.size > this.maxFileSize) {
            return {
                valid: false,
                error: `File "${file.name}" exceeds the 10MB size limit`
            };
        }

        // Check file type
        const fileType = file.type;
        const fileExtension = file.name.split('.').pop().toLowerCase();
        
        // Allow based on MIME type or extension
        const validExtensions = ['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png'];
        
        if (!this.allowedTypes.includes(fileType) && !validExtensions.includes(fileExtension)) {
            return {
                valid: false,
                error: `File type "${fileExtension}" is not supported`
            };
        }

        // Check for duplicate
        if (this.uploadedFiles.some(f => f.name === file.name && f.size === file.size)) {
            return {
                valid: false,
                error: `File "${file.name}" has already been uploaded`
            };
        }

        return { valid: true };
    }

    async uploadFile(file) {
        // Create file object with metadata
        const fileObj = {
            id: this.generateFileId(),
            name: file.name,
            size: file.size,
            type: file.type,
            uploadedAt: new Date().toISOString(),
            status: 'uploading',
            progress: 0,
            file: file
        };

        // Add to uploaded files list
        this.uploadedFiles.push(fileObj);
        
        // Add to UI
        this.addFileToUI(fileObj);

        try {
            // Create FormData for upload
            const formData = new FormData();
            formData.append('file', file);
            formData.append('fileId', fileObj.id);
            formData.append('clientId', window.matterIntake?.clientId || 'temp');
            formData.append('matterId', window.matterIntake?.matterId || 'temp');
            formData.append('metadata', JSON.stringify({
                name: file.name,
                size: file.size,
                type: file.type,
                uploadedAt: fileObj.uploadedAt
            }));

            // Upload to n8n
            const xhr = new XMLHttpRequest();
            
            // Track upload progress
            xhr.upload.addEventListener('progress', (e) => {
                if (e.lengthComputable) {
                    const progress = Math.round((e.loaded / e.total) * 100);
                    this.updateFileProgress(fileObj.id, progress);
                }
            });

            // Handle completion
            xhr.addEventListener('load', () => {
                if (xhr.status === 200) {
                    const response = JSON.parse(xhr.responseText);
                    this.handleUploadSuccess(fileObj.id, response);
                } else {
                    this.handleUploadError(fileObj.id, 'Upload failed');
                }
            });

            // Handle errors
            xhr.addEventListener('error', () => {
                this.handleUploadError(fileObj.id, 'Network error');
            });

            // Send request
            xhr.open('POST', this.n8nUploadUrl);
            xhr.send(formData);

        } catch (error) {
            console.error('Upload error:', error);
            this.handleUploadError(fileObj.id, error.message);
        }
    }

    generateFileId() {
        return 'FILE-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    }

    addFileToUI(fileObj) {
        const fileElement = document.createElement('div');
        fileElement.className = 'file-item';
        fileElement.id = `file-${fileObj.id}`;
        
        fileElement.innerHTML = `
            <div class="file-info">
                <div class="file-icon">
                    <i class="fa-solid fa-${this.getFileIcon(fileObj.type)}"></i>
                </div>
                <div class="file-details">
                    <div class="file-name">${this.escapeHtml(fileObj.name)}</div>
                    <div class="file-size">${this.formatFileSize(fileObj.size)}</div>
                    <div class="file-progress" style="display: block;">
                        <div class="progress-bar-container">
                            <div class="progress-bar-fill" style="width: 0%"></div>
                        </div>
                        <span class="progress-text">Uploading... 0%</span>
                    </div>
                </div>
            </div>
            <div class="file-actions">
                <button onclick="window.fileUploadManager.removeFile('${fileObj.id}')" title="Remove file">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
        `;
        
        this.uploadedFilesList.appendChild(fileElement);
        
        // Update document progress indicator
        this.updateDocumentProgress();
    }

    updateFileProgress(fileId, progress) {
        const fileElement = document.getElementById(`file-${fileId}`);
        if (fileElement) {
            const progressBar = fileElement.querySelector('.progress-bar-fill');
            const progressText = fileElement.querySelector('.progress-text');
            
            if (progressBar) {
                progressBar.style.width = `${progress}%`;
            }
            if (progressText) {
                progressText.textContent = `Uploading... ${progress}%`;
            }
        }

        // Update file object
        const fileObj = this.uploadedFiles.find(f => f.id === fileId);
        if (fileObj) {
            fileObj.progress = progress;
        }
    }

    handleUploadSuccess(fileId, response) {
        const fileElement = document.getElementById(`file-${fileId}`);
        if (fileElement) {
            // Hide progress bar
            const progressDiv = fileElement.querySelector('.file-progress');
            if (progressDiv) {
                progressDiv.style.display = 'none';
            }

            // Add success indicator
            const fileIcon = fileElement.querySelector('.file-icon');
            if (fileIcon) {
                fileIcon.innerHTML = '<i class="fa-solid fa-check-circle" style="color: #10b981;"></i>';
            }
        }

        // Update file object
        const fileObj = this.uploadedFiles.find(f => f.id === fileId);
        if (fileObj) {
            fileObj.status = 'uploaded';
            fileObj.remoteUrl = response.url;
            fileObj.airtableAttachmentId = response.attachmentId;
        }

        // Show success notification
        this.showNotification(`File "${fileObj.name}" uploaded successfully`, 'success');
        
        // Update progress
        this.updateDocumentProgress();
    }

    handleUploadError(fileId, error) {
        const fileElement = document.getElementById(`file-${fileId}`);
        if (fileElement) {
            // Update progress text to show error
            const progressText = fileElement.querySelector('.progress-text');
            if (progressText) {
                progressText.textContent = 'Upload failed';
                progressText.style.color = '#ef4444';
            }

            // Update icon to show error
            const fileIcon = fileElement.querySelector('.file-icon');
            if (fileIcon) {
                fileIcon.innerHTML = '<i class="fa-solid fa-exclamation-circle" style="color: #ef4444;"></i>';
            }
        }

        // Update file object
        const fileObj = this.uploadedFiles.find(f => f.id === fileId);
        if (fileObj) {
            fileObj.status = 'error';
            fileObj.error = error;
        }

        // Show error notification
        this.showError(`Failed to upload "${fileObj.name}": ${error}`);
    }

    removeFile(fileId) {
        // Remove from array
        this.uploadedFiles = this.uploadedFiles.filter(f => f.id !== fileId);
        
        // Remove from UI
        const fileElement = document.getElementById(`file-${fileId}`);
        if (fileElement) {
            fileElement.remove();
        }
        
        // Update progress
        this.updateDocumentProgress();
        
        // If file was uploaded, notify n8n to remove from storage
        const fileObj = this.uploadedFiles.find(f => f.id === fileId);
        if (fileObj && fileObj.status === 'uploaded') {
            this.notifyFileRemoval(fileId);
        }
    }

    async notifyFileRemoval(fileId) {
        try {
            await fetch(this.n8nUploadUrl, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    action: 'remove',
                    fileId: fileId
                })
            });
        } catch (error) {
            console.error('Error notifying file removal:', error);
        }
    }

    getFileIcon(fileType) {
        if (fileType.includes('pdf')) return 'file-pdf';
        if (fileType.includes('word') || fileType.includes('document')) return 'file-word';
        if (fileType.includes('text')) return 'file-lines';
        if (fileType.includes('image')) return 'file-image';
        return 'file';
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    updateDocumentProgress() {
        const documentsItem = document.getElementById('documentsProgressItem');
        if (documentsItem && this.uploadedFiles.length > 0) {
            const allUploaded = this.uploadedFiles.every(f => f.status === 'uploaded');
            if (allUploaded) {
                documentsItem.querySelector('i').className = 'fa-solid fa-check-circle progress-icon--complete';
                documentsItem.querySelector('span').textContent = `Documents Uploaded (${this.uploadedFiles.length})`;
            } else {
                documentsItem.querySelector('span').textContent = `Uploading Documents (${this.uploadedFiles.filter(f => f.status === 'uploaded').length}/${this.uploadedFiles.length})`;
            }
        }
    }

    getUploadedFiles() {
        return this.uploadedFiles.filter(f => f.status === 'uploaded');
    }

    getAllFiles() {
        return this.uploadedFiles;
    }

    showNotification(message, type = 'info') {
        if (window.matterIntake) {
            window.matterIntake.showNotification(message, type);
        }
    }

    showError(message) {
        if (window.matterIntake) {
            window.matterIntake.showError(message);
        }
    }

    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }
}

// Initialize file upload manager
document.addEventListener('DOMContentLoaded', () => {
    window.fileUploadManager = new FileUploadManager();
});