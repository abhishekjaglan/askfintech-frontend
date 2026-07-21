import React, { useState, useEffect, useRef } from 'react';
import type { DisplayMessage } from '../types';
import Message from './Message';
import PlanProgress from './PlanProgress';
import InputArea from './InputArea';
import ChatModeBar from './ChatModeBar';
import { useConversationStore } from '../stores/conversationStore';
import { useChatModeStore } from '../stores/chatModeStore';
import { useSSEChat } from '../hooks/useSSEChat';
import { useAuthStore } from '../stores/authStore';

interface ChatWindowProps {
    isLeftSidebarCollapsed?: boolean;
}

type CapabilityCardId = 'text2sql' | 'confluence' | 'github' | 'connected';

type CapabilityCard = {
    id: CapabilityCardId;
    title: string;
    description: string;
    example: string;
};

const CAPABILITY_CARDS: CapabilityCard[] = [
    {
        id: 'text2sql',
        title: 'Text2SQL Analytics',
        description: 'Run data-backed finance analysis on journal entries, ARCS KPIs, and close trends using natural language.',
        example: 'Use it for monthly trend, outlier, and variance analysis.'
    },
    {
        id: 'confluence',
        title: 'Confluence Knowledge',
        description: 'Find and summarize policies, SOPs, and process documentation directly from Confluence.',
        example: 'Use it for control interpretation and process clarifications.'
    },
    {
        id: 'github',
        title: 'GitHub Repository Context',
        description: 'Analyze repository structure and recent codebase changes to understand where logic lives.',
        example: 'Use it for repo-level impact and module ownership mapping.'
    },
    {
        id: 'connected',
        title: 'Connected Answers',
        description: 'Combine finance data, documentation, and engineering context into one actionable answer.',
        example: 'Use it for root cause and decision-ready summaries.'
    }
];

const STARTER_PROMPT_GROUPS = [
    {
        title: 'Finance Data (Text2SQL)',
        prompts: [
            'Show top 10 accounts by journal entry count in 2026 by month.',
            'Which COA segments are present in every available 2026 month?',
            'Compare MJE volumes for NCR vs CATM for the last 4 months.'
        ]
    },
    {
        title: 'ARCS / Post-Close KPIs',
        prompts: [
            'Summarize Key Callouts for ARCS this month vs previous month.',
            'Show open queue and % closed trend by region.',
            'Which org units have the highest late reconciliations?'
        ]
    },
    {
        title: 'Confluence Knowledge',
        prompts: [
            'Find the latest month-end close SOP and summarize critical controls.',
            'What documentation exists for ARCS Key Callouts interpretation?',
            'List Confluence pages about MJE approval policy changes.'
        ]
    },
    {
        title: 'GitHub Repository',
        prompts: [
            'Summarize repository changes related to planner-executor and chat UX.',
            'Which backend files implement text2sql validation and execution flow?',
            'Map key modules involved in session memory reuse and replanning.'
        ]
    }
];

const GET_STARTED_STEPS = [
    'Pick a starter prompt by outcome area.',
    'Refine with follow-ups (period, region, segment).',
    'Ask for concise decisions and next actions.'
];

const renderCapabilityIcon = (id: CapabilityCardId) => {
    switch (id) {
        case 'text2sql':
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 20V10" />
                    <path d="M10 20V4" />
                    <path d="M16 20v-6" />
                    <path d="M22 20v-9" />
                </svg>
            );
        case 'confluence':
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                    <path d="M14 3v6h6" />
                    <path d="M9 14h6" />
                    <path d="M9 18h4" />
                </svg>
            );
        case 'github':
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="6" cy="6" r="2" />
                    <circle cx="18" cy="6" r="2" />
                    <circle cx="12" cy="18" r="2" />
                    <path d="M8 7.5 10.5 16" />
                    <path d="M16 7.5 13.5 16" />
                    <path d="M8 6h8" />
                </svg>
            );
        case 'connected':
            return (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <path d="M8 9h8" />
                    <path d="M8 13h8" />
                    <path d="M8 17h5" />
                </svg>
            );
    }
};

const ChatWindow: React.FC<ChatWindowProps> = ({ isLeftSidebarCollapsed }) => {
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const { user } = useAuthStore();
    const appMode = useChatModeStore((s) => s.appMode);
    const selectedDatasets = useChatModeStore((s) => s.selectedDatasets);
    const allowWriteTools = useChatModeStore((s) => s.allowWriteTools);
    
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
            await sendStreamingMessage(text, conversationId, {
                allowWriteTools,
                selectedDatasets,
                mode: appMode
            });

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

    const showPlanProgress = isStreaming || ((streamingState.plan || streamingState.dagNodes) && !streamingState.finalAnswer);
    const isEmpty = messages.length === 0 && !isStreaming;
    const firstName = user?.firstName || user?.username || 'there';

    return (
        <div className={`chat-window-modern ${isLeftSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
            <ChatModeBar disabled={isLoading || isStreaming} />

            {/* Messages area */}
            <div className="chat-messages-area">
                {isEmpty ? (
                    <div className="chat-empty-state">
                        <div className="chat-empty-hero">
                            <div className="chat-empty-icon">
                                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                </svg>
                            </div>
                            <h2 className="chat-empty-title">Hi {firstName}! This is your Finance Copilot Workspace.</h2>
                            <p className="chat-empty-subtitle">
                                Ask one question and get guided analysis across finance data, Confluence knowledge, and repository context.
                            </p>
                        </div>

                        <div className="chat-capability-strip">
                            <span className="chat-capability-pill">Text2SQL</span>
                            <span className="chat-capability-pill">Confluence</span>
                            <span className="chat-capability-pill">Repository Context</span>
                            <span className="chat-capability-pill">Guided Prompts</span>
                        </div>

                        <div className="chat-get-started">
                            {GET_STARTED_STEPS.map((step, index) => (
                                <div key={step} className="chat-get-started-step">
                                    <span className="chat-get-started-number">{index + 1}</span>
                                    <span className="chat-get-started-text">{step}</span>
                                </div>
                            ))}
                        </div>

                        <div className="chat-capabilities-grid">
                            {CAPABILITY_CARDS.map((capability) => (
                                <div key={capability.title} className="chat-capability-card">
                                    <span className={`chat-capability-icon is-${capability.id}`}>
                                        {renderCapabilityIcon(capability.id)}
                                    </span>
                                    <div>
                                        <h3 className="chat-capability-title">{capability.title}</h3>
                                        <p className="chat-capability-desc">{capability.description}</p>
                                        <p className="chat-capability-example">{capability.example}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="chat-prompt-groups">
                            {STARTER_PROMPT_GROUPS.map((group) => (
                                <div key={group.title} className="chat-prompt-group">
                                    <h3 className="chat-prompt-group-title">{group.title}</h3>
                                    <div className="chat-prompt-chip-list">
                                        {group.prompts.map((prompt) => (
                                            <button
                                                key={prompt}
                                                className="chat-prompt-chip"
                                                onClick={() => handleSendMessage(prompt)}
                                            >
                                                {prompt}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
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
