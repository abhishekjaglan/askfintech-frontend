import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { AgentSelector } from './AgentSelector';
import type { Agent } from '../types/agent.types';

interface LeftSidebarProps {
    isCollapsed: boolean;
    selectedAgent: Agent;
    onAgentChange: (agent: Agent) => void;
}

const LeftSidebar: React.FC<LeftSidebarProps> = ({ isCollapsed, selectedAgent, onAgentChange }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const navigate = useNavigate();
    const { user, logout } = useAuthStore();

    // Get user initials
    const getInitials = () => {
        if (user?.firstName && user?.lastName) {
            return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
        } else if (user?.username) {
            return user.username.substring(0, 2).toUpperCase();
        } else if (user?.email) {
            return user.email.substring(0, 2).toUpperCase();
        }
        return 'U';
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const previousChats = [
        { id: 'chat1', title: 'Introduction to AI' },
        { id: 'chat2', title: 'History of NCR Atleos' },
        { id: 'chat3', title: 'React Best Practices' },
        { id: 'chat4', title: 'Tailwind CSS Guide' },
        { id: 'chat5', title: 'Vite Configuration' },
    ];

    const filteredChats = previousChats.filter(chat =>
        chat.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <aside className={`left-sidebar ${isCollapsed ? 'collapsed' : ''}`}>
            <div className="sidebar-content">
                {!isCollapsed && (
                    <>
                        <div className="sidebar-branding">
                            <span className="sidebar-brand-text">NCR ATLEOS</span>
                        </div>

                        <div className="search-container">
                            <input
                                type="text"
                                placeholder="Search chats..."
                                className="search-input"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        
                        {/* Agent Selector */}
                        <div className="mt-4 px-2">
                            <AgentSelector 
                                selectedAgent={selectedAgent}
                                onAgentChange={onAgentChange}
                            />
                        </div>
                    </>
                )}

                {!isCollapsed && (
                    <>
                        <nav className="chat-history-nav mt-4">
                            <ul className="chat-list">
                                {filteredChats.map(chat => (
                                    <li key={chat.id} className="chat-item">
                                        <a href="#" className="chat-link">
                                            <span className="chat-title">{chat.title}</span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        <div className="sidebar-footer">
                            <div className="user-profile">
                                <div className="profile-avatar">
                                    {getInitials()}
                                </div>
                                <div className="user-info">
                                    <div className="user-name text-sm font-medium text-gray-900 dark:text-white">
                                        {user?.firstName && user?.lastName 
                                            ? `${user.firstName} ${user.lastName}` 
                                            : user?.username || 'User'}
                                    </div>
                                    <span className="user-email">{user?.email}</span>
                                </div>
                                <button 
                                    className="settings-btn" 
                                    title="Logout"
                                    onClick={handleLogout}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                                        <polyline points="16 17 21 12 16 7"></polyline>
                                        <line x1="21" y1="12" x2="9" y2="12"></line>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </aside>
    );
};

export default LeftSidebar;