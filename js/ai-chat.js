/**
 * AI Chat Interface for Matter Intake
 * Handles conversational matter intake with AI guidance
 * Modified: August 6, 2025
 */

class AIChat {
    constructor(matterIntakeController) {
        this.controller = matterIntakeController;
        this.chatMessages = document.getElementById('chatMessages');
        this.chatInput = document.getElementById('chatInput');
        this.sendButton = document.getElementById('sendMessage');
        this.suggestions = document.getElementById('chatSuggestions');
        
        this.conversationContext = 'initial';
        this.extractedData = {};
        this.conversationHistory = [];
        
        this.init();
    }

    init() {
        this.attachEventListeners();
        this.initializeSuggestions();
        console.log('AI Chat initialized');
    }

    attachEventListeners() {
        // Send message button
        if (this.sendButton) {
            this.sendButton.addEventListener('click', () => this.sendMessage());
        }
        
        // Enter key to send message
        if (this.chatInput) {
            this.chatInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.sendMessage();
                }
            });
            
            // Auto-resize textarea
            this.chatInput.addEventListener('input', () => {
                this.chatInput.style.height = 'auto';
                this.chatInput.style.height = this.chatInput.scrollHeight + 'px';
            });
        }
    }

    initializeSuggestions() {
        const suggestionButtons = document.querySelectorAll('.suggestion-btn');
        suggestionButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.chatInput.value = btn.textContent;
                this.sendMessage();
            });
        });
    }

    async sendMessage() {
        const message = this.chatInput.value.trim();
        if (!message) return;
        
        // Add user message to chat
        this.addMessage(message, 'user');
        
        // Clear input
        this.chatInput.value = '';
        this.chatInput.style.height = 'auto';
        
        // Show typing indicator
        this.showTypingIndicator();
        
        try {
            // Send to AI and get response
            const aiResponse = await this.getAIResponse(message);
            
            // Remove typing indicator
            this.removeTypingIndicator();
            
            // Add AI response to chat
            this.addMessage(aiResponse.message, 'ai');
            
            // Update extracted data
            if (aiResponse.extractedData) {
                this.extractedData = { ...this.extractedData, ...aiResponse.extractedData };
            }
            
            // Update conversation context
            if (aiResponse.nextContext) {
                this.conversationContext = aiResponse.nextContext;
            }
            
            // Update suggestions
            this.updateSuggestions(aiResponse.suggestions || []);
            
            // Check if intake is complete
            if (aiResponse.complete) {
                this.handleIntakeComplete();
            }
            
        } catch (error) {
            console.error('AI Chat error:', error);
            this.removeTypingIndicator();
            this.addMessage('I apologize, but I encountered an error. Please try again or switch to the traditional form.', 'ai');
        }
    }

    addMessage(content, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.innerHTML = sender === 'ai' 
            ? '<i class="fa-solid fa-robot"></i>' 
            : '<i class="fa-solid fa-user"></i>';
        
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        
        // Handle multiple paragraphs
        const paragraphs = content.split('\n').filter(p => p.trim());
        paragraphs.forEach(paragraph => {
            const p = document.createElement('p');
            p.textContent = paragraph;
            messageContent.appendChild(p);
        });
        
        messageDiv.appendChild(avatar);
        messageDiv.appendChild(messageContent);
        
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
        
        // Store in conversation history
        this.conversationHistory.push({
            sender,
            content,
            timestamp: new Date().toISOString()
        });
    }

    showTypingIndicator() {
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message ai-message typing-indicator';
        typingDiv.innerHTML = `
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
        
        this.chatMessages.appendChild(typingDiv);
        this.scrollToBottom();
    }

    removeTypingIndicator() {
        const typingIndicator = this.chatMessages.querySelector('.typing-indicator');
        if (typingIndicator) {
            typingIndicator.remove();
        }
    }

    scrollToBottom() {
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    async getAIResponse(userMessage) {
        // This would integrate with your AI service (OpenAI, etc.)
        // For now, we'll simulate intelligent responses based on context
        
        const response = await this.simulateAIResponse(userMessage);
        return response;
    }

    async simulateAIResponse(userMessage) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
        
        const lowerMessage = userMessage.toLowerCase();
        let response = {
            message: '',
            extractedData: {},
            nextContext: this.conversationContext,
            suggestions: [],
            complete: false
        };
        
        // Context-based responses
        switch (this.conversationContext) {
            case 'initial':
                response = this.handleInitialContext(lowerMessage);
                break;
            case 'matter_type':
                response = this.handleMatterTypeContext(lowerMessage);
                break;
            case 'urgency':
                response = this.handleUrgencyContext(lowerMessage);
                break;
            case 'services':
                response = this.handleServicesContext(lowerMessage);
                break;
            case 'strategy':
                response = this.handleStrategyContext(lowerMessage);
                break;
            case 'additional_info':
                response = this.handleAdditionalInfoContext(lowerMessage);
                break;
            default:
                response.message = "I understand. Can you provide any additional details that might be relevant to your case?";
        }
        
        return response;
    }

    handleInitialContext(message) {
        let extractedData = {};
        let nextContext = 'matter_type';
        
        // Extract matter type
        if (message.includes('business') || message.includes('company') || message.includes('contract')) {
            extractedData.matterType = 'Business';
        } else if (message.includes('personal') || message.includes('family') || message.includes('divorce')) {
            extractedData.matterType = 'Personal';
        }
        
        // Extract urgency
        if (message.includes('urgent') || message.includes('immediately') || message.includes('asap')) {
            extractedData.urgencyLevel = 'Critical';
        } else if (message.includes('soon') || message.includes('quickly')) {
            extractedData.urgencyLevel = 'High';
        }
        
        let responseMessage = "Thank you for sharing that information. ";
        
        if (extractedData.matterType) {
            responseMessage += `I can see this is a ${extractedData.matterType.toLowerCase()} matter. `;
            nextContext = 'urgency';
        }
        
        if (extractedData.urgencyLevel) {
            responseMessage += `I understand this has ${extractedData.urgencyLevel.toLowerCase()} priority. `;
            nextContext = 'services';
        }
        
        if (!extractedData.matterType) {
            responseMessage += "To better assist you, could you tell me if this is primarily a business matter or a personal legal issue?";
        } else if (!extractedData.urgencyLevel) {
            responseMessage += "How urgent is this matter? Do you need immediate attention or is this something that can be addressed over the next few weeks?";
        } else {
            responseMessage += "What specific type of legal assistance are you looking for? For example, do you need document review, legal advice, or representation?";
        }
        
        return {
            message: responseMessage,
            extractedData,
            nextContext,
            suggestions: this.getSuggestionsForContext(nextContext),
            complete: false
        };
    }

    handleMatterTypeContext(message) {
        let extractedData = {};
        
        if (message.includes('business') || message.includes('company') || message.includes('commercial')) {
            extractedData.matterType = 'Business';
        } else if (message.includes('personal') || message.includes('individual') || message.includes('family')) {
            extractedData.matterType = 'Personal';
        } else if (message.includes('both')) {
            extractedData.matterType = 'Both';
        }
        
        let responseMessage = extractedData.matterType 
            ? `Got it, this is a ${extractedData.matterType.toLowerCase()} matter. Now, how urgent is this situation? Do you need immediate attention or can this be handled over the next few weeks?`
            : "I'd like to understand whether this is primarily a business legal matter or a personal legal issue. This helps me provide more targeted assistance.";
        
        return {
            message: responseMessage,
            extractedData,
            nextContext: extractedData.matterType ? 'urgency' : 'matter_type',
            suggestions: extractedData.matterType ? ['Very urgent', 'Within a few days', 'Within a few weeks', 'No rush'] : ['Business matter', 'Personal matter', 'Both business and personal'],
            complete: false
        };
    }

    handleUrgencyContext(message) {
        let extractedData = {};
        
        if (message.includes('urgent') || message.includes('immediately') || message.includes('critical')) {
            extractedData.urgencyLevel = 'Critical';
        } else if (message.includes('soon') || message.includes('few days') || message.includes('high')) {
            extractedData.urgencyLevel = 'High';
        } else if (message.includes('weeks') || message.includes('normal')) {
            extractedData.urgencyLevel = 'Normal';
        } else if (message.includes('no rush') || message.includes('low')) {
            extractedData.urgencyLevel = 'Low';
        }
        
        let responseMessage = extractedData.urgencyLevel 
            ? `Understood, this has ${extractedData.urgencyLevel.toLowerCase()} priority. What type of legal services do you need? Are you looking for document review, legal advice, representation, or something else?`
            : "Could you help me understand the timeline? Is this something that needs immediate attention, or do you have more time to work on this?";
        
        return {
            message: responseMessage,
            extractedData,
            nextContext: extractedData.urgencyLevel ? 'services' : 'urgency',
            suggestions: extractedData.urgencyLevel ? ['Document review', 'Legal advice', 'Representation', 'Contract help'] : ['Immediate attention needed', 'Within a few days', 'Within a few weeks', 'No specific deadline'],
            complete: false
        };
    }

    handleServicesContext(message) {
        let extractedData = {};
        let services = [];
        
        if (message.includes('review') || message.includes('analyze')) {
            services.push('Review Documents/Situation');
        }
        if (message.includes('respond') || message.includes('reply')) {
            services.push('Respond to Documents/Inquiry');
        }
        if (message.includes('advice') || message.includes('guidance') || message.includes('strategy')) {
            services.push('Provide Strategy/Guidance');
        }
        if (message.includes('defend') || message.includes('response to legal action')) {
            services.push('Respond to Legal Action');
        }
        if (message.includes('negotiate') || message.includes('demand letter')) {
            services.push('Initiate Informal Action');
        }
        if (message.includes('lawsuit') || message.includes('sue') || message.includes('court')) {
            services.push('Initiate Formal Action');
        }
        
        if (services.length > 0) {
            extractedData.servicesNeeded = services;
        }
        
        let responseMessage = services.length > 0 
            ? `Perfect, I understand you need help with ${services.join(', ').toLowerCase()}. What approach would you prefer - aggressive action, a balanced approach, or something more collaborative?`
            : "What specific legal services are you looking for? For example, do you need someone to review documents, provide legal advice, handle negotiations, or represent you in court?";
        
        return {
            message: responseMessage,
            extractedData,
            nextContext: services.length > 0 ? 'strategy' : 'services',
            suggestions: services.length > 0 ? ['Aggressive approach', 'Balanced/fair approach', 'Collaborative approach'] : ['Review documents', 'Legal advice', 'Negotiations', 'Court representation'],
            complete: false
        };
    }

    handleStrategyContext(message) {
        let extractedData = {};
        
        if (message.includes('aggressive') || message.includes('strong') || message.includes('fight')) {
            extractedData.strategy = 'Aggressive';
        } else if (message.includes('balanced') || message.includes('fair') || message.includes('reasonable')) {
            extractedData.strategy = 'Neutral/Fair';
        } else if (message.includes('collaborative') || message.includes('peaceful') || message.includes('passive')) {
            extractedData.strategy = 'Passive';
        }
        
        let responseMessage = extractedData.strategy 
            ? `I understand you prefer a ${extractedData.strategy.toLowerCase()} approach. Is there anything else about your situation or goals that you'd like me to know?`
            : "What approach would work best for your situation? Would you prefer to take strong action, maintain a balanced approach, or try to resolve things collaboratively?";
        
        return {
            message: responseMessage,
            extractedData,
            nextContext: extractedData.strategy ? 'additional_info' : 'strategy',
            suggestions: extractedData.strategy ? ['That covers everything', 'I have more details', 'What about budget?'] : ['Take strong action', 'Balanced approach', 'Collaborative resolution'],
            complete: false
        };
    }

    handleAdditionalInfoContext(message) {
        let responseMessage = "Thank you for all that information. I have a good understanding of your legal matter now. ";
        
        if (message.includes('budget') || message.includes('cost') || message.includes('fee')) {
            responseMessage += "Regarding budget, we offer flexible arrangements and can discuss costs during your consultation. ";
        }
        
        responseMessage += "Based on our conversation, I'll prepare a summary of your matter for our legal team. Would you like to review the details I've collected before we proceed?";
        
        return {
            message: responseMessage,
            extractedData: {},
            nextContext: 'complete',
            suggestions: ['Yes, show me the summary', 'Proceed with submission', 'I have more to add'],
            complete: true
        };
    }

    getSuggestionsForContext(context) {
        const suggestions = {
            initial: ['Business contract dispute', 'Employment issue', 'Real estate matter', 'Family law issue'],
            matter_type: ['Business matter', 'Personal matter', 'Both business and personal'],
            urgency: ['Immediate attention needed', 'Within a few days', 'Within a few weeks', 'No specific deadline'],
            services: ['Review documents', 'Legal advice', 'Negotiations', 'Court representation'],
            strategy: ['Take strong action', 'Balanced approach', 'Collaborative resolution'],
            additional_info: ['That covers everything', 'I have more details', 'What about budget?']
        };
        
        return suggestions[context] || [];
    }

    updateSuggestions(suggestions) {
        if (!this.suggestions || suggestions.length === 0) return;
        
        this.suggestions.innerHTML = '';
        suggestions.forEach(suggestion => {
            const btn = document.createElement('button');
            btn.className = 'suggestion-btn';
            btn.textContent = suggestion;
            btn.addEventListener('click', () => {
                this.chatInput.value = suggestion;
                this.sendMessage();
            });
            this.suggestions.appendChild(btn);
        });
    }

    handleIntakeComplete() {
        // Convert extracted data to form format and populate the form
        this.populateFormFromChat();
        
        // Show completion message
        setTimeout(() => {
            this.addMessage("Perfect! I've collected all the information needed for your matter intake. You can review and submit the details, or switch to the traditional form if you'd like to make any changes.", 'ai');
            
            // Add action buttons
            const actionDiv = document.createElement('div');
            actionDiv.className = 'chat-actions';
            actionDiv.innerHTML = `
                <button class="btn btn--primary" onclick="matterIntake.switchMethod('form')">
                    <i class="fa-solid fa-edit"></i>
                    Review & Submit
                </button>
                <button class="btn btn--outline" onclick="matterIntake.submitFromChat()">
                    <i class="fa-solid fa-paper-plane"></i>
                    Submit Now
                </button>
            `;
            
            this.chatMessages.appendChild(actionDiv);
            this.scrollToBottom();
        }, 1000);
    }

    populateFormFromChat() {
        // Map extracted data to form fields
        const fieldMappings = {
            matterType: 'matterType',
            urgencyLevel: 'urgencyLevel',
            strategy: 'strategy',
            servicesNeeded: 'servicesNeeded'
        };
        
        Object.keys(fieldMappings).forEach(chatKey => {
            const formFieldName = fieldMappings[chatKey];
            const value = this.extractedData[chatKey];
            
            if (value) {
                const element = document.querySelector(`[name="${formFieldName}"]`);
                if (element) {
                    if (element.type === 'checkbox' && Array.isArray(value)) {
                        // Handle multiple checkboxes
                        value.forEach(val => {
                            const checkbox = document.querySelector(`[name="${formFieldName}"][value="${val}"]`);
                            if (checkbox) checkbox.checked = true;
                        });
                    } else if (Array.isArray(value)) {
                        element.value = value[0]; // Take first value for single selects
                    } else {
                        element.value = value;
                    }
                }
            }
        });
        
        // Create matter description from conversation
        const matterDescriptionField = document.getElementById('matterDescription');
        if (matterDescriptionField && this.conversationHistory.length > 0) {
            const userMessages = this.conversationHistory
                .filter(msg => msg.sender === 'user')
                .map(msg => msg.content)
                .join('\n\n');
            
            matterDescriptionField.value = `Matter details collected through AI chat:\n\n${userMessages}`;
        }
        
        console.log('Form populated from chat data:', this.extractedData);
    }

    // Method to submit directly from chat
    async submitFromChat() {
        this.populateFormFromChat();
        
        // Validate required fields
        const requiredFields = ['matterDescription', 'matterType', 'urgencyLevel'];
        let isValid = true;
        
        requiredFields.forEach(fieldName => {
            const field = document.getElementById(fieldName);
            if (!field || !field.value.trim()) {
                isValid = false;
            }
        });
        
        // Check services needed
        const servicesChecked = document.querySelectorAll('input[name="servicesNeeded"]:checked');
        if (servicesChecked.length === 0) {
            isValid = false;
        }
        
        if (!isValid) {
            this.addMessage("I need to collect a bit more information before we can submit. Let me switch you to the form to complete the required details.", 'ai');
            setTimeout(() => {
                this.controller.switchMethod('form');
            }, 2000);
            return;
        }
        
        // Submit the form
        try {
            await this.controller.handleFormSubmit(new Event('submit'));
        } catch (error) {
            console.error('Chat submission error:', error);
            this.addMessage("There was an error submitting your intake. Please try using the traditional form.", 'ai');
        }
    }
}

// Add CSS for typing indicator and chat actions
const chatStyles = `
<style>
.typing-dots {
    display: flex;
    gap: 4px;
    padding: 8px 0;
}

.typing-dots span {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #cbd5e1;
    animation: typing 1.4s infinite ease-in-out;
}

.typing-dots span:nth-child(1) { animation-delay: -0.32s; }
.typing-dots span:nth-child(2) { animation-delay: -0.16s; }

@keyframes typing {
    0%, 80%, 100% { transform: scale(0.8); opacity: 0.5; }
    40% { transform: scale(1); opacity: 1; }
}

.chat-actions {
    display: flex;
    gap: 1rem;
    justify-content: center;
    padding: 1rem;
    margin: 1rem 0;
}

.chat-actions .btn {
    min-width: 140px;
}

@media (max-width: 480px) {
    .chat-actions {
        flex-direction: column;
    }
    
    .chat-actions .btn {
        width: 100%;
    }
}
</style>
`;

document.head.insertAdjacentHTML('beforeend', chatStyles);
