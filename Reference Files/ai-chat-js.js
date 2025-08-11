// ai-chat.js - AI Chat Integration for Matter Intake
// Handles conversation flow, data extraction, and n8n AI integration

class AIChat {
    constructor(matterIntakeController) {
        this.controller = matterIntakeController;
        this.conversation = [];
        this.extractedData = {};
        this.currentContext = 'initial';
        this.n8nAIWebhook = 'YOUR_N8N_AI_WEBHOOK_URL'; // Replace with your n8n AI webhook
        
        this.questionFlow = {
            initial: {
                questions: [
                    "Could you describe your legal matter in your own words?",
                    "What brings you here today for legal assistance?"
                ],
                nextContext: 'matter_type'
            },
            matter_type: {
                questions: [
                    "Is this matter related to your business, personal life, or both?",
                    "Would you classify this as a business or personal legal issue?"
                ],
                nextContext: 'urgency'
            },
            urgency: {
                questions: [
                    "How urgent is this matter? Do you have any deadlines or court dates?",
                    "When do you need this resolved by?"
                ],
                nextContext: 'services'
            },
            services: {
                questions: [
                    "What specific help are you looking for? For example, document review, legal response, or strategy guidance?",
                    "What would you like our attorneys to do for you?"
                ],
                nextContext: 'additional_info'
            },
            additional_info: {
                questions: [
                    "Is there anything else important about your case that I should know?",
                    "Do you have any documents that relate to this matter?"
                ],
                nextContext: 'complete'
            }
        };
        
        this.init();
    }

    init() {
        this.chatMessages = document.getElementById('chatMessages');
        this.chatInput = document.getElementById('chatInput');
        this.sendBtn = document.getElementById('sendChatMessage');
        this.suggestions = document.getElementById('chatSuggestions');
        
        this.attachEventListeners();
    }

    attachEventListeners() {
        // Send button
        this.sendBtn?.addEventListener('click', () => this.sendMessage());
        
        // Enter key to send (Shift+Enter for new line)
        this.chatInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // Auto-resize textarea
        this.chatInput?.addEventListener('input', (e) => {
            this.autoResizeTextarea(e.target);
            this.sendBtn.disabled = !e.target.value.trim();
        });
        
        // Suggestion buttons
        this.suggestions?.querySelectorAll('.suggestion-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.chatInput.value = e.target.textContent;
                this.sendMessage();
            });
        });
    }

    autoResizeTextarea(textarea) {
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    }

    async sendMessage() {
        const message = this.chatInput.value.trim();
        if (!message) return;
        
        // Add user message to chat
        this.addMessage(message, 'user');
        
        // Clear input
        this.chatInput.value = '';
        this.sendBtn.disabled = true;
        this.chatInput.style.height = 'auto';
        
        // Hide suggestions after first message
        if (this.suggestions) {
            this.suggestions.style.display = 'none';
        }
        
        // Save to conversation history
        this.conversation.push({
            role: 'user',
            content: message,
            timestamp: new Date().toISOString()
        });
        
        // Show typing indicator
        this.showTypingIndicator();
        
        try {
            // Process message and get AI response
            const response = await this.processUserMessage(message);
            
            // Remove typing indicator
            this.removeTypingIndicator();
            
            // Add AI response
            this.addMessage(response.message, 'bot');
            
            // Save AI response to conversation
            this.conversation.push({
                role: 'assistant',
                content: response.message,
                timestamp: new Date().toISOString(),
                extractedData: response.extractedData
            });
            
            // Update extracted data
            if (response.extractedData) {
                this.mergeExtractedData(response.extractedData);
            }
            
            // Check if we have enough information
            if (response.complete || this.currentContext === 'complete') {
                this.handleCompletedIntake();
            }
            
        } catch (error) {
            console.error('Error processing message:', error);
            this.removeTypingIndicator();
            this.addMessage("I'm sorry, I encountered an error. Please try again or switch to the form method.", 'bot');
        }
    }

    async processUserMessage(message) {
        try {
            // Send to n8n for AI processing
            const response = await fetch(this.n8nAIWebhook, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: message,
                    context: this.currentContext,
                    conversation: this.conversation.slice(-10), // Last 10 messages for context
                    extractedData: this.extractedData,
                    clientData: this.controller.clientData
                })
            });
            
            if (!response.ok) {
                throw new Error('AI processing failed');
            }
            
            const result = await response.json();
            
            // Update context based on response
            if (result.nextContext) {
                this.currentContext = result.nextContext;
            } else {
                // Move to next context in flow
                this.moveToNextContext();
            }
            
            return {
                message: result.response || this.generateLocalResponse(message),
                extractedData: result.extractedData,
                complete: result.complete || false
            };
            
        } catch (error) {
            console.error('n8n AI error:', error);
            // Fallback to local processing
            return this.processLocally(message);
        }
    }

    processLocally(message) {
        // Local fallback processing when n8n is unavailable
        const lowerMessage = message.toLowerCase();
        
        // Extract data patterns
        const extractedData = {};
        
        // Matter type detection
        if (lowerMessage.includes('business') || lowerMessage.includes('company')) {
            extractedData.matterType = 'Business';
        } else if (lowerMessage.includes('personal') || lowerMessage.includes('individual')) {
            extractedData.matterType = 'Personal';
        }
        
        // Urgency detection
        if (lowerMessage.includes('urgent') || lowerMessage.includes('immediately') || lowerMessage.includes('asap')) {
            extractedData.urgencyLevel = 'Critical';
        } else if (lowerMessage.includes('soon') || lowerMessage.includes('days')) {
            extractedData.urgencyLevel = 'High';
        } else if (lowerMessage.includes('weeks')) {
            extractedData.urgencyLevel = 'Normal';
        }
        
        // Service detection
        if (lowerMessage.includes('review')) {
            extractedData.services = extractedData.services || [];
            extractedData.services.push('Review Documents/Situation');
        }
        if (lowerMessage.includes('respond') || lowerMessage.includes('response')) {
            extractedData.services = extractedData.services || [];
            extractedData.services.push('Respond to Documents/Inquiry');
        }
        if (lowerMessage.includes('strategy') || lowerMessage.includes('advice')) {
            extractedData.services = extractedData.services || [];
            extractedData.services.push('Provide Strategy/Guidance');
        }
        
        // Generate appropriate response
        const response = this.generateLocalResponse(message);
        
        // Move to next context
        this.moveToNextContext();
        
        return {
            message: response,
            extractedData: extractedData,
            complete: this.currentContext === 'complete'
        };
    }

    generateLocalResponse(userMessage) {
        // Generate contextual response based on current flow position
        const currentFlow = this.questionFlow[this.currentContext];
        
        if (!currentFlow || this.currentContext === 'complete') {
            return this.generateSummaryResponse();
        }
        
        // Get next question from flow
        const questions = currentFlow.questions;
        const randomQuestion = questions[Math.floor(Math.random() * questions.length)];
        
        // Add acknowledgment of user's input
        const acknowledgments = [
            "Thank you for that information.",
            "I understand.",
            "That's helpful to know.",
            "I've noted that down."
        ];
        
        const ack = acknowledgments[Math.floor(Math.random() * acknowledgments.length)];
        
        return `${ack} ${randomQuestion}`;
    }

    generateSummaryResponse() {
        return `Thank you for providing all that information. I've captured the following details about your legal matter:

• Matter Type: ${this.extractedData.matterType || 'To be determined'}
• Urgency: ${this.extractedData.urgencyLevel || 'Normal'}
• Services Needed: ${(this.extractedData.services || []).join(', ') || 'General consultation'}

I'll now prepare this information for review by our legal team. Would you like to upload any supporting documents? You can use the upload area on the right, or click "Continue" to proceed without documents.`;
    }

    moveToNextContext() {
        const currentFlow = this.questionFlow[this.currentContext];
        if (currentFlow && currentFlow.nextContext) {
            this.currentContext = currentFlow.nextContext;
        }
    }

    mergeExtractedData(newData) {
        // Merge new extracted data with existing
        Object.keys(newData).forEach(key => {
            if (Array.isArray(newData[key])) {
                this.extractedData[key] = this.extractedData[key] || [];
                this.extractedData[key] = [...new Set([...this.extractedData[key], ...newData[key]])];
            } else {
                this.extractedData[key] = newData[key];
            }
        });
        
        // Update progress
        this.updateDataCompleteness();
    }

    updateDataCompleteness() {
        // Check which required fields we have
        const requiredFields = ['matterType', 'urgencyLevel', 'services'];
        const completedFields = requiredFields.filter(field => this.extractedData[field]);
        
        const completeness = (completedFields.length / requiredFields.length) * 100;
        
        // Update UI to show completeness
        if (completeness >= 70) {
            // Show option to complete intake
            this.addQuickAction('Complete Intake', () => this.handleCompletedIntake());
        }
    }

    addMessage(content, type) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message message--${type}`;
        
        messageDiv.innerHTML = `
            <div class="message-avatar">
                <i class="fa-solid fa-${type === 'bot' ? 'robot' : 'user'}"></i>
            </div>
            <div class="message-content">
                <p>${this.escapeHtml(content)}</p>
            </div>
        `;
        
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    showTypingIndicator() {
        const indicator = document.createElement('div');
        indicator.className = 'message message--bot typing-indicator';
        indicator.id = 'typingIndicator';
        
        indicator.innerHTML = `
            <div class="message-avatar">
                <i class="fa-solid fa-robot"></i>
            </div>
            <div class="message-content">
                <div class="typing-dots">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            </div>
        `;
        
        this.chatMessages.appendChild(indicator);
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    removeTypingIndicator() {
        const indicator = document.getElementById('typingIndicator');
        if (indicator) {
            indicator.remove();
        }
    }

    addQuickAction(text, callback) {
        const actionBtn = document.createElement('button');
        actionBtn.className = 'quick-action-btn';
        actionBtn.textContent = text;
        actionBtn.onclick = callback;
        
        const lastMessage = this.chatMessages.lastElementChild;
        if (lastMessage && lastMessage.classList.contains('message--bot')) {
            const content = lastMessage.querySelector('.message-content');
            content.appendChild(actionBtn);
        }
    }

    async handleCompletedIntake() {
        // Show completion message
        this.addMessage("Excellent! I have all the information I need. Let me prepare your matter intake for submission.", 'bot');
        
        // Prepare data for submission
        const intakeData = {
            ...this.extractedData,
            matterDescription: this.conversation.map(msg => 
                msg.role === 'user' ? msg.content : ''
            ).filter(Boolean).join('\n\n'),
            intakeMethod: 'ai_chat',
            conversation: this.conversation
        };
        
        // Send to controller for processing
        this.controller.matterData = intakeData;
        
        // Trigger form submission flow
        await this.controller.sendToN8N({
            clientId: this.controller.clientId,
            matterId: this.controller.generateMatterId(),
            clientData: this.controller.clientData,
            matterData: intakeData,
            timestamp: new Date().toISOString(),
            intakeMethod: 'ai_chat'
        });
        
        // Update UI
        this.controller.updateProgressIndicator('complete');
        this.controller.showDocumentUploadFocus();
        
        // Add final message
        this.addMessage("Your matter intake has been submitted successfully! You can now upload any supporting documents using the panel on the right.", 'bot');
    }

    getConversationData() {
        return {
            conversation: this.conversation,
            extractedData: this.extractedData,
            currentContext: this.currentContext
        };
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

    initialize() {
        // Called when AI chat is selected
        this.chatInput.focus();
    }
}

// Export for use in main controller
window.AIChat = AIChat;