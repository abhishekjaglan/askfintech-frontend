import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useConversationStore } from '../stores/conversationStore';
import { usePermission } from '../hooks/usePermission';
import { useAccessRequestStore } from '../stores/accessRequestStore';
import ConversationList from './ConversationList';

interface LeftSidebarProps {
    isCollapsed: boolean;
    onCloseMobile?: () => void;
    showConversationHistory?: boolean;
}

const LeftSidebar: React.FC<LeftSidebarProps> = ({ isCollapsed, onCloseMobile, showConversationHistory = false }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, logout } = useAuthStore();
    const { clearActiveConversation, reset: resetConversations } = useConversationStore();
    const hasAssignRoles = usePermission('admin', 'assign_roles');
    const hasApproveRequests = usePermission('admin', 'approve_requests');
    const hasAnyAdmin = hasAssignRoles || hasApproveRequests;
    const hasJiraIntake = usePermission('jira_intake', 'submit');
    const pendingPermissions = useAccessRequestStore(s => s.pendingPermissions);
    const isJiraPending = !hasJiraIntake && pendingPermissions.includes('jira_intake:submit');
    const isAdminPending = !hasAnyAdmin && (
        pendingPermissions.includes('admin:assign_roles') ||
        pendingPermissions.includes('admin:approve_requests')
    );
    const requestAccess = useAccessRequestStore(s => s.requestAccess);

    const handleLogout = () => {
        logout();
        resetConversations();
        navigate('/login');
    };

    const handleNewChat = () => {
        clearActiveConversation();
        navigate('/chat');
        onCloseMobile?.();
    };

    const handleNavigate = (path: string) => {
        navigate(path);
        onCloseMobile?.();
    };

    const isActive = (path: string) => location.pathname === path;
    const isChatActive = location.pathname === '/chat';

    return (
        <>
            {/* Mobile overlay backdrop */}
            {!isCollapsed && (
                <div className="sidebar-backdrop" onClick={onCloseMobile} />
            )}
            <aside className={`left-sidebar ${isCollapsed ? 'collapsed' : ''}`}>
                <div className="sidebar-content">
                    {!isCollapsed && (
                        <>
                            {/* Navigation Links */}
                            <nav className="sidebar-nav">
                                <button
                                    onClick={() => handleNavigate('/')}
                                    className={`sidebar-nav-item ${isActive('/') ? 'active' : ''}`}
                                >
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                                        <polyline points="9 22 9 12 15 12 15 22" />
                                    </svg>
                                    <span>Home</span>
                                </button>

                                <button
                                    onClick={() => handleNavigate('/chat')}
                                    className={`sidebar-nav-item has-detail ${isChatActive ? 'active' : ''}`}
                                >
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                    </svg>
                                    <span className="sidebar-nav-content">
                                        <span className="sidebar-nav-title">AFT CoPilot</span>
                                        <span className="sidebar-nav-subtitle">Ask data, docs, and repository context questions</span>
                                    </span>
                                </button>

                                <button
                                    onClick={() => handleNavigate('/reconciliation')}
                                    className={`sidebar-nav-item has-detail ${isActive('/reconciliation') || location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/reconciliation/') ? 'active' : ''}`}
                                >
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                                        <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                                        <path d="M9 14l2 2 4-4" />
                                    </svg>
                                    <span className="sidebar-nav-content">
                                        <span className="sidebar-nav-title">Finance Insights & Analytics</span>
                                        <span className="sidebar-nav-subtitle">MJE and ARCS dashboards with drilldowns</span>
                                    </span>
                                </button>

                                <button
                                    onClick={() => hasJiraIntake ? handleNavigate('/jira-intake') : !isJiraPending ? requestAccess('jira_intake:submit') : undefined}
                                    className={`sidebar-nav-item ${isActive('/jira-intake') ? 'active' : ''} ${!hasJiraIntake ? 'locked' : ''}`}
                                >
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                        <polyline points="14 2 14 8 20 8" />
                                        <line x1="12" y1="18" x2="12" y2="12" />
                                        <line x1="9" y1="15" x2="15" y2="15" />
                                    </svg>
                                    <span>Jira Intake</span>
                                    {!hasJiraIntake && (
                                        <span className="nav-badge">
                                            {isJiraPending ? '⏳' : '🔒'}
                                        </span>
                                    )}
                                </button>

                                <button
                                    onClick={() => hasAnyAdmin ? handleNavigate('/admin/users') : !isAdminPending ? requestAccess('admin:assign_roles') : undefined}
                                    className={`sidebar-nav-item ${isActive('/admin/users') ? 'active' : ''} ${!hasAnyAdmin ? 'locked' : ''}`}
                                >
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                        <circle cx="9" cy="7" r="4" />
                                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                                    </svg>
                                    <span>User Management</span>
                                    {!hasAnyAdmin && (
                                        <span className="nav-badge">
                                            {isAdminPending ? '⏳' : '🔒'}
                                        </span>
                                    )}
                                </button>
                            </nav>

                            {/* Chat History — only when on /chat */}
                            {showConversationHistory && (
                                <>
                                    <div className="sidebar-divider" />

                                    {/* New Chat Button */}
                                    <div className="sidebar-new-chat">
                                        <button onClick={handleNewChat} className="new-chat-sidebar-btn">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M12 5v14M5 12h14" />
                                            </svg>
                                            <span>New Chat</span>
                                        </button>
                                    </div>

                                    {/* Conversation History */}
                                    <div className="conversation-history" style={{ 
                                        flex: 1, 
                                        display: 'flex', 
                                        flexDirection: 'column',
                                        overflow: 'hidden'
                                    }}>
                                        <ConversationList />
                                    </div>
                                </>
                            )}

                            <div className="sidebar-footer">
                                <div className="user-profile">
                                    <div className="user-info">
                                        <div className="user-name text-sm font-medium text-gray-900 dark:text-white mb-0">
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
                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
        </>
    );
};

export default LeftSidebar;
