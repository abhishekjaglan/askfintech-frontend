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
                className={`max-w-[70%] rounded-lg p-4 ${
                    isUser
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100'
                }`}
            >
                {/* Agent badge for assistant messages */}
                {!isUser && agent && (
                    <div className="mb-2 flex items-center gap-2 text-xs opacity-80">
                        <span>{agent.icon}</span>
                        <span className="font-medium">{agent.name}</span>
                    </div>
                )}
                
                <FormattedChatMessage content={message.content} />
                
                <div className="mt-2 text-xs opacity-70 flex items-center justify-between">
                    <span>{new Date(message.timestamp).toLocaleTimeString()}</span>
                </div>
            </div>
        </div>
    );
};

export default Message;