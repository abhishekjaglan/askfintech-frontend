import React from 'react';
import FormattedChatMessage from './FormattedChatMessage';
import type { DisplayMessage } from '../types';
import { useAuthStore } from '../stores/authStore';

interface MessageProps {
    message: DisplayMessage;
}

const Message: React.FC<MessageProps> = ({ message }) => {
    const isUser = message.role === 'user';
    const { user } = useAuthStore();

    const userInitials = user?.firstName && user?.lastName
        ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
        : (user?.username || 'U').substring(0, 2).toUpperCase();

    return (
        <div className={`chat-message ${isUser ? 'chat-message-user' : 'chat-message-assistant'}`}>
            {/* Avatar */}
            {!isUser && (
                <div className="chat-avatar chat-avatar-ai">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2a7 7 0 0 1 7 7c0 2.38-1.19 4.47-3 5.74V17a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-2.26C6.19 13.47 5 11.38 5 9a7 7 0 0 1 7-7z" />
                        <line x1="9" y1="21" x2="15" y2="21" />
                    </svg>
                </div>
            )}

            {/* Bubble */}
            <div className={`chat-bubble ${isUser ? 'chat-bubble-user' : 'chat-bubble-assistant'}`}>
                <FormattedChatMessage content={message.content} visualization={message.visualization} />
                <div className="chat-message-time">
                    {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
            </div>

            {/* User avatar */}
            {isUser && (
                <div className="chat-avatar chat-avatar-user">
                    <span>{userInitials}</span>
                </div>
            )}
        </div>
    );
};

export default Message;
