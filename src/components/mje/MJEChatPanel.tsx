/**
 * MJEChatPanel — Inline chat for the MJE Dashboard
 *
 * A collapsible, right-anchored chat panel that sends natural-language
 * questions to the MJE text-to-SQL agent and renders formatted markdown
 * responses with optional chart visualisations.
 *
 * Uses the same /api/chat backend endpoint with agentType = 'manual_journal_entries'.
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { sendMessageToBackend } from '../../services/api';
import { AgentType } from '../../types/agent.types';
import FormattedChatMessage from '../FormattedChatMessage';

/**
 * crypto.randomUUID() is only available in secure contexts (HTTPS / localhost).
 * When running over plain HTTP this polyfill generates a compliant v4 UUID instead.
 */
function generateId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    // RFC-4122 v4 UUID fallback
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

const MJEChatPanel: React.FC = () => {
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [conversationId, setConversationId] = useState<string | undefined>();
    const bottomRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Auto-scroll to bottom on new messages
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, loading]);

    // Focus input when panel opens
    useEffect(() => {
        if (open) setTimeout(() => inputRef.current?.focus(), 150);
    }, [open]);

    /* -------------------------------------------------------------- */
    /*  Send message                                                   */
    /* -------------------------------------------------------------- */
    const handleSend = useCallback(async () => {
        const text = input.trim();
        if (!text || loading) return;

        const userMsg: ChatMessage = {
            id: generateId(),
            role: 'user',
            content: text,
            timestamp: new Date(),
        };
        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setLoading(true);

        try {
            const res = await sendMessageToBackend(
                text,
                AgentType.MANUAL_JOURNAL_ENTRIES,
                conversationId,
                0.3, // lower temperature for SQL accuracy
            );

            if (res.conversationId) setConversationId(res.conversationId);

            const assistantMsg: ChatMessage = {
                id: generateId(),
                role: 'assistant',
                content: res.assistantResponse,
                timestamp: new Date(),
            };
            setMessages((prev) => [...prev, assistantMsg]);
        } catch (err: any) {
            const errorMsg: ChatMessage = {
                id: generateId(),
                role: 'assistant',
                content: `⚠️ ${err.message || 'Something went wrong. Please try again.'}`,  
                timestamp: new Date(),
            };
            setMessages((prev) => [...prev, errorMsg]);
        } finally {
            setLoading(false);
        }
    }, [input, loading, conversationId]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    /* -------------------------------------------------------------- */
    /*  Render                                                         */
    /* -------------------------------------------------------------- */

    // Floating toggle button (always visible)
    if (!open) {
        return (
            <button
                onClick={() => setOpen(true)}
                aria-label="Open MJE Chat"
                style={{
                    position: 'fixed',
                    bottom: 28,
                    right: 28,
                    zIndex: 1000,
                    width: 56,
                    height: 56,
                    borderRadius: '50%',
                    border: 'none',
                    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                    color: '#fff',
                    fontSize: 24,
                    cursor: 'pointer',
                    boxShadow: '0 6px 24px rgba(99,102,241,0.45)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                }}
                onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.08)';
                    e.currentTarget.style.boxShadow = '0 8px 32px rgba(99,102,241,0.55)';
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.boxShadow = '0 6px 24px rgba(99,102,241,0.45)';
                }}
                title="Ask a question about MJE data"
            >
                💬
            </button>
        );
    }

    // Expanded panel
    return (
        <div
            style={{
                position: 'fixed',
                bottom: 28,
                right: 28,
                zIndex: 1000,
                width: 440,
                maxHeight: 'calc(100vh - 140px)',
                borderRadius: 16,
                background: '#ffffff',
                boxShadow: '0 12px 48px rgba(0,0,0,0.18)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                border: '1px solid #e5e7eb',
                animation: 'mjeChatSlideUp 0.25s ease-out',
            }}
        >
            {/* ---- Header ---- */}
            <div
                style={{
                    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                    padding: '14px 18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexShrink: 0,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 20 }}>🏦</span>
                    <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>MJE Assistant</div>
                        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)' }}>Ask anything about journal entries</div>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                    {messages.length > 0 && (
                        <button
                            onClick={() => { setMessages([]); setConversationId(undefined); }}
                            style={{
                                background: 'rgba(255,255,255,0.15)',
                                border: 'none',
                                borderRadius: 8,
                                color: '#fff',
                                cursor: 'pointer',
                                padding: '4px 10px',
                                fontSize: 11,
                                fontWeight: 600,
                                transition: 'background 0.15s',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.25)'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.15)'; }}
                            title="Clear chat"
                        >
                            Clear
                        </button>
                    )}
                    <button
                        onClick={() => setOpen(false)}
                        style={{
                            background: 'rgba(255,255,255,0.15)',
                            border: 'none',
                            borderRadius: 8,
                            color: '#fff',
                            cursor: 'pointer',
                            padding: '4px 10px',
                            fontSize: 16,
                            lineHeight: 1,
                            transition: 'background 0.15s',
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.25)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.15)'; }}
                        title="Minimise"
                    >
                        ✕
                    </button>
                </div>
            </div>

            {/* ---- Messages area ---- */}
            <div
                style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '16px 18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                    minHeight: 280,
                    maxHeight: 'calc(100vh - 320px)',
                }}
            >
                {messages.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '40px 16px', color: '#94a3b8' }}>
                        <div style={{ fontSize: 32, marginBottom: 12 }}>🏦</div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
                            MJE Chat Assistant
                        </div>
                        <div style={{ fontSize: 12, lineHeight: 1.6 }}>
                            Ask questions in plain English, e.g.<br />
                            <em>"How many entries per region?"</em><br />
                            <em>"Top 10 accounts by USD volume"</em><br />
                            <em>"Show expense entries for US"</em>
                        </div>
                    </div>
                )}

                {messages.map((msg) => (
                    <div
                        key={msg.id}
                        style={{
                            display: 'flex',
                            justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                        }}
                    >
                        <div
                            style={{
                                maxWidth: '88%',
                                padding: msg.role === 'user' ? '10px 14px' : '12px 16px',
                                borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                                background: msg.role === 'user'
                                    ? 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)'
                                    : '#f8fafc',
                                color: msg.role === 'user' ? '#fff' : '#1e293b',
                                fontSize: 13,
                                lineHeight: 1.55,
                                border: msg.role === 'assistant' ? '1px solid #e5e7eb' : 'none',
                                wordBreak: 'break-word',
                            }}
                        >
                            {msg.role === 'user' ? (
                                msg.content
                            ) : (
                                <FormattedChatMessage content={msg.content} />
                            )}
                        </div>
                    </div>
                ))}

                {/* Typing indicator */}
                {loading && (
                    <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                        <div
                            style={{
                                padding: '10px 16px',
                                borderRadius: '14px 14px 14px 4px',
                                background: '#f8fafc',
                                border: '1px solid #e5e7eb',
                                display: 'flex',
                                gap: 5,
                                alignItems: 'center',
                            }}
                        >
                            <span className="mje-chat-dot" style={{ animationDelay: '0s' }} />
                            <span className="mje-chat-dot" style={{ animationDelay: '0.15s' }} />
                            <span className="mje-chat-dot" style={{ animationDelay: '0.3s' }} />
                        </div>
                    </div>
                )}

                <div ref={bottomRef} />
            </div>

            {/* ---- Input ---- */}
            <div
                style={{
                    padding: '12px 16px',
                    borderTop: '1px solid #e5e7eb',
                    display: 'flex',
                    gap: 8,
                    background: '#fff',
                    flexShrink: 0,
                }}
            >
                <input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about MJE data…"
                    disabled={loading}
                    style={{
                        flex: 1,
                        padding: '10px 14px',
                        borderRadius: 10,
                        border: '1.5px solid #e5e7eb',
                        fontSize: 13,
                        outline: 'none',
                        transition: 'border-color 0.15s',
                        background: loading ? '#f9fafb' : '#fff',
                    }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = '#6366f1'; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = '#e5e7eb'; }}
                />
                <button
                    onClick={handleSend}
                    disabled={loading || !input.trim()}
                    style={{
                        padding: '0 16px',
                        borderRadius: 10,
                        border: 'none',
                        background: loading || !input.trim()
                            ? '#e5e7eb'
                            : 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                        color: '#fff',
                        cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
                        fontSize: 14,
                        fontWeight: 600,
                        transition: 'opacity 0.15s',
                    }}
                >
                    ↑
                </button>
            </div>

            {/* ---- Inline keyframe + dot styles ---- */}
            <style>{`
                @keyframes mjeChatSlideUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to   { opacity: 1; transform: translateY(0); }
                }
                @keyframes mjeChatBounce {
                    0%, 80%, 100% { transform: scale(0.4); opacity: 0.4; }
                    40% { transform: scale(1); opacity: 1; }
                }
                .mje-chat-dot {
                    width: 7px; height: 7px; border-radius: 50%;
                    background: #94a3b8; display: inline-block;
                    animation: mjeChatBounce 1.2s infinite ease-in-out;
                }
            `}</style>
        </div>
    );
};

export default MJEChatPanel;
