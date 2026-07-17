import React, { useEffect, useState } from 'react';
import { useConversationStore, type Conversation } from '../stores/conversationStore';
import { FiTrash2, FiEdit2, FiCheck, FiX } from 'react-icons/fi';

const ConversationList: React.FC = () => {
    const {
        conversations,
        activeConversationId,
        isLoadingConversations,
        fetchConversations,
        selectConversation,
        deleteConversation,
        renameConversation
    } = useConversationStore();

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState('');

    useEffect(() => {
        fetchConversations();
    }, [fetchConversations]);

    const handleSelectConversation = (id: string) => {
        selectConversation(id);
    };

    const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (window.confirm('Are you sure you want to delete this conversation?')) {
            try {
                await deleteConversation(id);
            } catch (error) {
                console.error('Failed to delete conversation:', error);
            }
        }
    };

    const startEditing = (conversation: Conversation, e: React.MouseEvent) => {
        e.stopPropagation();
        setEditingId(conversation._id);
        setEditingTitle(conversation.title);
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditingTitle('');
    };

    const saveEditing = async (id: string) => {
        if (editingTitle.trim()) {
            try {
                await renameConversation(id, editingTitle.trim());
                setEditingId(null);
                setEditingTitle('');
            } catch (error) {
                console.error('Failed to rename conversation:', error);
            }
        }
    };

    const formatTimestamp = (date: Date): string => {
        const now = new Date();
        const messageDate = new Date(date);
        const diffMs = now.getTime() - messageDate.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        
        return messageDate.toLocaleDateString();
    };

    if (isLoadingConversations) {
        return (
            <div className="conversation-list-loading" style={{ padding: '20px', textAlign: 'center' }}>
                <p>Loading conversations...</p>
            </div>
        );
    }

    return (
        <div className="conversation-list" style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            height: '100%',
            overflow: 'hidden'
        }}>
            {/* Conversations List */}
            <div style={{ 
                flex: 1, 
                overflowY: 'auto',
                padding: '8px'
            }}>
                {conversations.length === 0 ? (
                    <div style={{ 
                        padding: '20px', 
                        textAlign: 'center', 
                        color: '#666',
                        fontSize: '14px'
                    }}>
                        No conversations yet. Start a new chat!
                    </div>
                ) : (
                    conversations.map((conversation) => (
                        <div
                            key={conversation._id}
                            onClick={() => handleSelectConversation(conversation._id)}
                            style={{
                                padding: '12px',
                                marginBottom: '6px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                backgroundColor: activeConversationId === conversation._id 
                                    ? 'rgba(0, 61, 43, 0.1)' 
                                    : 'transparent',
                                border: activeConversationId === conversation._id
                                    ? '1px solid #003D2B'
                                    : '1px solid transparent',
                                transition: 'all 0.2s ease',
                                position: 'relative'
                            }}
                            onMouseEnter={(e) => {
                                if (activeConversationId !== conversation._id) {
                                    e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.05)';
                                }
                            }}
                            onMouseLeave={(e) => {
                                if (activeConversationId !== conversation._id) {
                                    e.currentTarget.style.backgroundColor = 'transparent';
                                }
                            }}
                        >
                            {editingId === conversation._id ? (
                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                    <input
                                        type="text"
                                        value={editingTitle}
                                        onChange={(e) => setEditingTitle(e.target.value)}
                                        onClick={(e) => e.stopPropagation()}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') saveEditing(conversation._id);
                                            if (e.key === 'Escape') cancelEditing();
                                        }}
                                        autoFocus
                                        style={{
                                            flex: 1,
                                            padding: '4px 8px',
                                            border: '1px solid #003D2B',
                                            borderRadius: '4px',
                                            fontSize: '14px'
                                        }}
                                    />
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            saveEditing(conversation._id);
                                        }}
                                        style={{
                                            padding: '4px',
                                            backgroundColor: '#003D2B',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '4px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center'
                                        }}
                                    >
                                        <FiCheck size={14} />
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            cancelEditing();
                                        }}
                                        style={{
                                            padding: '4px',
                                            backgroundColor: '#ccc',
                                            color: '#333',
                                            border: 'none',
                                            borderRadius: '4px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center'
                                        }}
                                    >
                                        <FiX size={14} />
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div style={{ 
                                        display: 'flex', 
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-start',
                                        marginBottom: '4px'
                                    }}>
                                        <div style={{ 
                                            fontWeight: '500', 
                                            fontSize: '14px',
                                            color: '#333',
                                            flex: 1,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap'
                                        }}>
                                            {conversation.title}
                                        </div>
                                        <div style={{ 
                                            display: 'flex', 
                                            gap: '6px',
                                            opacity: 0,
                                            transition: 'opacity 0.2s'
                                        }}
                                        className="conversation-actions">
                                            <button
                                                onClick={(e) => startEditing(conversation, e)}
                                                style={{
                                                    padding: '4px',
                                                    background: 'none',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    color: '#666',
                                                    display: 'flex',
                                                    alignItems: 'center'
                                                }}
                                                title="Rename"
                                            >
                                                <FiEdit2 size={14} />
                                            </button>
                                            <button
                                                onClick={(e) => handleDeleteConversation(conversation._id, e)}
                                                style={{
                                                    padding: '4px',
                                                    background: 'none',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    color: '#d32f2f',
                                                    display: 'flex',
                                                    alignItems: 'center'
                                                }}
                                                title="Delete"
                                            >
                                                <FiTrash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                    {conversation.lastMessage && (
                                        <div style={{ 
                                            fontSize: '12px', 
                                            color: '#666',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                            marginBottom: '4px'
                                        }}>
                                            {conversation.lastMessage.content}
                                        </div>
                                    )}
                                    <div style={{ 
                                        fontSize: '11px', 
                                        color: '#999',
                                        display: 'flex',
                                        justifyContent: 'space-between'
                                    }}>
                                        <span>{formatTimestamp(conversation.updatedAt)}</span>
                                        <span>{conversation.messageCount} messages</span>
                                    </div>
                                </>
                            )}
                        </div>
                    ))
                )}
            </div>

            <style>{`
                .conversation-list > div:hover .conversation-actions {
                    opacity: 1 !important;
                }
            `}</style>
        </div>
    );
};

export default ConversationList;
