import React, { useState, useEffect, useRef } from 'react';
import { sendMessageToBackend } from '../services/api';
import type { DisplayMessage } from '../types';
import type { Agent } from '../types/agent.types';
import Message from './Message';
import InputArea from './InputArea';
import Spinner from './Spinner';
import { useConversationStore } from '../stores/conversationStore';

interface ChatWindowProps {
    isLeftSidebarCollapsed?: boolean;
    selectedAgent: Agent;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ isLeftSidebarCollapsed, selectedAgent }) => {
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    
    // Get conversation state from store
    const {
        messages: storeMessages,
        activeConversationId,
        hasMore,
        isLoadingMessages,
        createConversation,
        addMessage,
        loadMoreMessages
    } = useConversationStore();

    // Convert store messages to DisplayMessage format
    const messages: DisplayMessage[] = storeMessages.map(msg => ({
        id: msg._id,
        role: msg.role,
        content: msg.content,
        timestamp: new Date(msg.timestamp).toISOString(),
        agentType: msg.agentType,
        sources: msg.sources,
        visualization: msg.visualization
    }));

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSendMessage = async (text: string) => {
        if (!text.trim()) return;

        setIsLoading(true);

        try {
            // Create or get conversation ID
            let conversationId = activeConversationId;
            if (!conversationId) {
                const newConversation = await createConversation();
                conversationId = newConversation._id;
            }

            // Create user message for optimistic update
            const userMessage = {
                _id: `temp-user-${Date.now()}`,
                conversationId,
                userId: '', // Will be set by backend
                role: 'user' as const,
                content: text,
                agentType: selectedAgent.type,
                timestamp: new Date()
            };

            // Optimistically add user message
            addMessage(userMessage);

            // Send to backend with conversation ID
            const response = await sendMessageToBackend(
                text, 
                selectedAgent.type, 
                conversationId
            );

            // Create assistant message
            const assistantMessage = {
                _id: `temp-assistant-${Date.now()}`,
                conversationId: response.conversationId || conversationId,
                userId: '', // Will be set by backend
                role: 'assistant' as const,
                content: response.assistantResponse,
                sources: response.sources,
                agentType: selectedAgent.type,
                timestamp: new Date(),
                visualization: response.visualization
            };

            // Add assistant message
            addMessage(assistantMessage);

        } catch (error) {
            console.error('Failed to send message:', error);
            const errorMessage = {
                _id: `error-${Date.now()}`,
                conversationId: activeConversationId || '',
                userId: '',
                role: 'assistant' as const,
                content: 'Sorry, I encountered an error. Please try again.',
                timestamp: new Date()
            };
            addMessage(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    const handleLoadMore = () => {
        if (!isLoadingMessages && hasMore) {
            loadMoreMessages();
        }
    };

    return (
        <div className={`chat-window ${isLeftSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
            <div className="message-list">
                {hasMore && (
                    <div className="load-more-container" style={{ textAlign: 'center', padding: '10px' }}>
                        <button 
                            onClick={handleLoadMore} 
                            disabled={isLoadingMessages}
                            className="load-more-button"
                            style={{
                                padding: '8px 16px',
                                backgroundColor: '#003D2B',
                                color: 'white',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: isLoadingMessages ? 'not-allowed' : 'pointer',
                                opacity: isLoadingMessages ? 0.6 : 1
                            }}
                        >
                            {isLoadingMessages ? 'Loading...' : 'Load More Messages'}
                        </button>
                    </div>
                )}
                {messages.map(msg => (
                    <Message key={msg.id} message={msg} />
                ))}
                {isLoading && (
                    <div className="spinner-container">
                        <Spinner />
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
            <InputArea onSendMessage={handleSendMessage} disabled={isLoading} />
        </div>
    );
};

export default ChatWindow;