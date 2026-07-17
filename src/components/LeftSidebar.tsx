import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useConversationStore } from '../stores/conversationStore';
import { AgentSelector } from './AgentSelector';
import ConversationList from './ConversationList';
import type { Agent } from '../types/agent.types';

interface LeftSidebarProps {
    isCollapsed: boolean;
    selectedAgent: Agent;
    onAgentChange: (agent: Agent) => void;
}

const LeftSidebar: React.FC<LeftSidebarProps> = ({ isCollapsed, selectedAgent, onAgentChange }) => {
    const navigate = useNavigate();
    const { user, logout } = useAuthStore();
    const { reset: resetConversations } = useConversationStore();

    const handleLogout = () => {
        logout();
        resetConversations(); // Clear conversation state on logout
        navigate('/login');
    };

    return (
        <aside className={`left-sidebar ${isCollapsed ? 'collapsed' : ''}`}>
            <div className="sidebar-content">
                {!isCollapsed && (
                    <>
                        {/* <div className="sidebar-branding flex items-center justify-center">
                            <div className="user-name text-lg font-medium text-gray-900 dark:text-white">
                                {user?.firstName && user?.lastName 
                                    ? `${user.firstName} ${user.lastName}` 
                                    : user?.username || 'User'}
                            </div>
                        </div> */}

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
                        {/* Conversation History */}
                        <div className="conversation-history mt-4" style={{ 
                            flex: 1, 
                            display: 'flex', 
                            flexDirection: 'column',
                            overflow: 'hidden'
                        }}>
                            <ConversationList />
                        </div>

                        <div className="sidebar-footer">
                            <div className="user-profile">
                                <div className="user-info">
                                    <div className="user-name text-lg font-medium text-gray-900 dark:text-white mb-0">
                                        {user?.firstName && user?.lastName 
                                            ? `${user.firstName} ${user.lastName}` 
                                            : user?.username || 'User'}
                                    </div>
                                    <span className="user-email mt-0">{user?.email}</span>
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