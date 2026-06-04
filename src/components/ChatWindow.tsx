import React, { useState, useEffect, useRef } from 'react';
import { sendMessageToBackend } from '../services/api';
import type { DisplayMessage } from '../types';
import Message from './Message';
import PlanProgress from './PlanProgress';
import InputArea from './InputArea';
import Spinner from './Spinner';
import { useConversationStore } from '../stores/conversationStore';
import { useSSEChat } from '../hooks/useSSEChat';

interface ChatWindowProps {
    isLeftSidebarCollapsed?: boolean;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ isLeftSidebarCollapsed }) => {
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

    // SSE streaming hook
    const { streamingState, sendStreamingMessage, isStreaming } = useSSEChat({
        onComplete: (answer, metadata) => {
            // Add assistant message when streaming completes
            const assistantMessage = {
                _id: `stream-assistant-${Date.now()}`,
                conversationId: activeConversationId || '',
                userId: '',
                role: 'assistant' as const,
                content: answer,
                timestamp: new Date(),
                metadata: metadata as any
            };
            addMessage(assistantMessage);
        },
        onError: (error) => {
            const errorMessage = {
                _id: `error-${Date.now()}`,
                conversationId: activeConversationId || '',
                userId: '',
                role: 'assistant' as const,
                content: `Sorry, I encountered an error: ${error}`,
                timestamp: new Date()
            };
            addMessage(errorMessage);
        }
    });

    // Convert store messages to DisplayMessage format
    const messages: DisplayMessage[] = storeMessages.map(msg => ({
        id: msg._id,
        role: msg.role,
        content: msg.content,
        timestamp: new Date(msg.timestamp).toISOString(),
        sources: msg.sources,
        visualization: msg.visualization
    }));

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, streamingState.plan]);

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
                userId: '',
                role: 'user' as const,
                content: text,
                timestamp: new Date()
            };

            // Optimistically add user message
            addMessage(userMessage);

            // Use SSE streaming endpoint
            await sendStreamingMessage(text, conversationId);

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

    const showPlanProgress = isStreaming || (streamingState.plan && !streamingState.finalAnswer);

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

                {/* Plan Progress — shown during streaming */}
                {showPlanProgress && (
                    <div className="flex justify-start">
                        <div className="max-w-[70%] rounded-lg pl-3 py-2" style={{ backgroundColor: 'rgba(243, 244, 246, 0.3)' }}>
                            <PlanProgress streamingState={streamingState} />
                        </div>
                    </div>
                )}

                {/* Legacy spinner for non-streaming loading states */}
                {isLoading && !isStreaming && (
                    <div className="spinner-container">
                        <Spinner />
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
            <InputArea onSendMessage={handleSendMessage} disabled={isLoading || isStreaming} />
        </div>
    );
};

export default ChatWindow;
