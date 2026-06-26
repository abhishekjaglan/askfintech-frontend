import React from 'react';
import type { DisplayMessage } from '../types';
import { useAuthStore } from '../stores/authStore';
import ChatAvatar from './chat/ChatAvatar';
import ChatMessageBubble from './chat/ChatMessageBubble';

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
            {!isUser && (
                <ChatAvatar isUser={false} userInitials={userInitials} />
            )}

            <div className="chat-message-body">
                <ChatMessageBubble message={message} isUser={isUser} />
            </div>

            {isUser && (
                <ChatAvatar isUser={true} userInitials={userInitials} />
            )}
        </div>
    );
};

export default Message;
