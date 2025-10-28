import React, { useState, useEffect, useRef } from 'react';
import { sendMessageToBackend } from '../services/api';
import type { DisplayMessage } from '../types';
import type { Agent } from '../types/agent.types';
import Message from './Message';
import InputArea from './InputArea';
import Spinner from './Spinner';

interface ChatWindowProps {
    isLeftSidebarCollapsed?: boolean;
    selectedAgent: Agent;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ isLeftSidebarCollapsed, selectedAgent }) => {
    const [messages, setMessages] = useState<DisplayMessage[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSendMessage = async (text: string) => {
        if (!text.trim()) return;

        const userMessage: DisplayMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: text,
            timestamp: new Date().toISOString(),
            agentType: selectedAgent.type, // Add agent metadata
        };
        setMessages(prev => [...prev, userMessage]);
        setIsLoading(true);

        try {
            const response = await sendMessageToBackend(text, selectedAgent.type);
            const assistantMessage: DisplayMessage = {
                id: `assistant-${Date.now()}`,
                role: 'assistant',
                content: response.assistantResponse,
                timestamp: new Date().toISOString(),
                agentType: selectedAgent.type, // Add agent metadata
            };
            setMessages(prev => [...prev, assistantMessage]);
        } catch (error) {
            console.error('Failed to send message:', error);
            const errorMessage: DisplayMessage = {
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: 'Sorry, I encountered an error. Please try again.',
                timestamp: new Date().toISOString(),
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className={`chat-window ${isLeftSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
            <div className="message-list">
                {messages.map(msg => (
                    <Message key={msg.id} message={msg} />
                ))}
                {isLoading && (
                    <div className="spinner-container">
                        <Spinner />
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
            <InputArea onSendMessage={handleSendMessage} disabled={isLoading} />
        </div>
    );
};

export default ChatWindow;