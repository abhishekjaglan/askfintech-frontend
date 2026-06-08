import React, { useState, useEffect, useRef } from 'react';
import type { DisplayMessage } from '../types';
import Message from './Message';
import PlanProgress from './PlanProgress';
import InputArea from './InputArea';
import { useConversationStore } from '../stores/conversationStore';
import { useSSEChat } from '../hooks/useSSEChat';
import { useAuthStore } from '../stores/authStore';

interface ChatWindowProps {
    isLeftSidebarCollapsed?: boolean;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ isLeftSidebarCollapsed }) => {
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const { user } = useAuthStore();
    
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
            let conversationId = activeConversationId;
            if (!conversationId) {
                const newConversation = await createConversation();
                conversationId = newConversation._id;
            }

            const userMessage = {
                _id: `temp-user-${Date.now()}`,
                conversationId,
                userId: '',
                role: 'user' as const,
                content: text,
                timestamp: new Date()
            };

            addMessage(userMessage);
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
    const isEmpty = messages.length === 0 && !isStreaming;
    const firstName = user?.firstName || user?.username || 'there';

    return (
        <div className={`chat-window-modern ${isLeftSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
            {/* Messages area */}
            <div className="chat-messages-area">
                {isEmpty ? (
                    <div className="chat-empty-state">
                        <div className="chat-empty-icon">
                            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                            </svg>
                        </div>
                        <h2 className="chat-empty-title">Hi {firstName}! How can I help?</h2>
                        <p className="chat-empty-subtitle">
                            Ask me about journal entries, reconciliation data, finance processes, or anything else.
                        </p>
                        <div className="chat-suggestions">
                            <button className="chat-suggestion-chip" onClick={() => handleSendMessage('Show me the top 10 accounts by journal entry volume this month')}>
                                📊 Top accounts by JE volume
                            </button>
                            <button className="chat-suggestion-chip" onClick={() => handleSendMessage('What regions have the highest MJE activity?')}>
                                🌍 Regional MJE activity
                            </button>
                            <button className="chat-suggestion-chip" onClick={() => handleSendMessage('Summarize the ATR aging report')}>
                                📋 ATR aging summary
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="chat-messages-list">
                        {hasMore && (
                            <div className="chat-load-more">
                                <button 
                                    onClick={handleLoadMore} 
                                    disabled={isLoadingMessages}
                                    className="chat-load-more-btn"
                                >
                                    {isLoadingMessages ? (
                                        <span className="chat-load-spinner" />
                                    ) : (
                                        <>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <polyline points="17 11 12 6 7 11" />
                                                <polyline points="17 18 12 13 7 18" />
                                            </svg>
                                            Load earlier messages
                                        </>
                                    )}
                                </button>
                            </div>
                        )}
                        {messages.map(msg => (
                            <Message key={msg.id} message={msg} />
                        ))}

                        {showPlanProgress && (
                            <div className="chat-plan-progress-wrap">
                                <PlanProgress streamingState={streamingState} />
                            </div>
                        )}

                        {isLoading && !isStreaming && (
                            <div className="chat-typing-indicator">
                                <div className="typing-dot" />
                                <div className="typing-dot" />
                                <div className="typing-dot" />
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>
                )}
            </div>

            {/* Input area */}
            <InputArea onSendMessage={handleSendMessage} disabled={isLoading || isStreaming} />
        </div>
    );
};

export default ChatWindow;
