import React from 'react';
import FormattedChatMessage from './FormattedChatMessage';
import { getAgentByType } from '../types/agent.types';
import type { DisplayMessage } from '../types';

interface MessageProps {
    message: DisplayMessage;
}

const Message: React.FC<MessageProps> = ({ message }) => {
    const isUser = message.role === 'user';
    const agent = message.agentType ? getAgentByType(message.agentType as any) : null;

    return (
        <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
            <div
                className={`max-w-[70%] rounded-lg pl-3 py-1 text-gray-900 dark:text-gray-100`}
                style={{
                    backgroundColor: isUser 
                        ? 'rgba(243, 244, 246, 0.3)' // Light mode user - 70% opacity
                        : 'rgba(243, 244, 246, 0.3)'  // Light mode system - 20% opacity
                }}
            >
                {/* Agent badge for assistant messages */}
                {!isUser && agent && (
                    <div className="flex items-center gap-1 text-xs opacity-60">
                        <span>{agent.icon}</span>
                        <span className="font-medium">{agent.name}</span>
                    </div>
                )}
                
                <FormattedChatMessage content={message.content} visualization={message.visualization} />
                
                <div className="text-xs opacity-70 flex items-center justify-between">
                    <span>{new Date(message.timestamp).toLocaleTimeString()}</span>
                </div>
            </div>
        </div>
    );
};

export default Message;