import React from 'react';
import type { DisplayMessage } from '../../types';
import FormattedChatMessage from '../FormattedChatMessage';

interface ChatMessageBubbleProps {
    message: DisplayMessage;
    isUser: boolean;
}

const ChatMessageBubble: React.FC<ChatMessageBubbleProps> = ({ message, isUser }) => {
    return (
        <div className={`chat-bubble ${isUser ? 'chat-bubble-user' : 'chat-bubble-assistant'}`}>
            <div className="chat-bubble-content">
                <FormattedChatMessage content={message.content} visualization={message.visualization} />
            </div>
            <div className="chat-message-time">
                {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
        </div>
    );
};

export default ChatMessageBubble;
