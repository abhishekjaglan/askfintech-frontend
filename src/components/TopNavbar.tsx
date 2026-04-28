import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useConversationStore } from '../stores/conversationStore';
import { useAnyPermission, usePermission } from '../hooks/usePermission';
import { useAccessRequestStore } from '../stores/accessRequestStore';
import { useNotificationStore } from '../stores/notificationStore';
import apiClient from '../services/api';

interface TopNavbarProps {
     onNewChat?: () => void;
     onToggleSidebar?: () => void;
     isLeftSidebarCollapsed?: boolean;
}

/**
 * Format UTC timestamp to EST display string
 */
function formatToEST(isoString: string | null): string {
     if (!isoString) return 'N/A';
     try {
          const date = new Date(isoString);
          return date.toLocaleString('en-US', {
               timeZone: 'America/New_York',
               month: 'short',
               day: 'numeric',
               hour: '2-digit',
               minute: '2-digit',
               hour12: true
          }) + ' ET';
     } catch {
          return 'N/A';
     }
}

const TopNavbar: React.FC<TopNavbarProps> = ({ onToggleSidebar, isLeftSidebarCollapsed }) => {
     const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
     const [lastRefresh, setLastRefresh] = useState<string | null>(null);
     const profileMenuRef = useRef<HTMLDivElement>(null);
     const navigate = useNavigate();
     const location = useLocation();
     const { user, logout } = useAuthStore();
     const { clearActiveConversation, reset: resetConversations } = useConversationStore();
     const hasAnyDashboard = useAnyPermission(['dashboard:mje', 'dashboard:atr', 'dashboard:catm']);
     const hasAssignRoles = usePermission('admin', 'assign_roles');
     const hasApproveRequests = usePermission('admin', 'approve_requests');
     const hasAnyAdmin = hasAssignRoles || hasApproveRequests;
     const hasJiraIntake = usePermission('jira_intake', 'submit');
     const requestAccess = useAccessRequestStore(s => s.requestAccess);
     const pendingCount = useNotificationStore(s => s.pendingCount);
     const toggleNotificationPanel = useNotificationStore(s => s.togglePanel);
     const fetchNotificationCount = useNotificationStore(s => s.fetchCount);

     // Poll notification count for admins
     useEffect(() => {
          if (!hasApproveRequests) return;
          fetchNotificationCount();
          const interval = setInterval(fetchNotificationCount, 60000);
          return () => clearInterval(interval);
     }, [hasApproveRequests, fetchNotificationCount]);

     // Determine which dashboard we're on
     const isATRDashboard = location.pathname.startsWith('/atr');
     const isMJEDashboard = location.pathname.startsWith('/mje-dashboard');
     const showLastRefresh = isATRDashboard || isMJEDashboard;

     // Fetch last refresh time based on current route
     useEffect(() => {
          if (!showLastRefresh) {
               setLastRefresh(null);
               return;
          }

          const fetchLastRefresh = async () => {
               try {
                    if (isMJEDashboard) {
                         const res = await apiClient.get('/mje/last-refresh');
                         setLastRefresh(res.data?.data?.lastRefresh || null);
                    } else {
                         const res = await apiClient.get('/atr/kpis/current');
                         setLastRefresh(res.data?.data?.last_load_time || null);
                    }
               } catch (err) {
                    console.error('Failed to fetch last refresh:', err);
               }
          };

          fetchLastRefresh();
     }, [location.pathname, isMJEDashboard, showLastRefresh]);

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

     const handleNewChat = () => {
          clearActiveConversation();
     };

     // Add click outside handler for profile menu
     useEffect(() => {
          const handleClickOutside = (event: MouseEvent) => {
               if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
                    setIsProfileMenuOpen(false);
               }
          };

          if (isProfileMenuOpen) {
               document.addEventListener('mousedown', handleClickOutside);
          }

          return () => {
               document.removeEventListener('mousedown', handleClickOutside);
          };
     }, [isProfileMenuOpen]);

     const handleLogout = () => {
          logout();
          resetConversations();
          navigate('/login');
     };

     return (
          <nav className="top-navbar">
               <div className="navbar-brand">
                    {onToggleSidebar && (
                         <button onClick={onToggleSidebar} className="sidebar-toggle-btn" title={isLeftSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}>
                              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                   <line x1="3" y1="12" x2="21" y2="12"></line>
                                   <line x1="3" y1="6" x2="21" y2="6"></line>
                                   <line x1="3" y1="18" x2="21" y2="18"></line>
                              </svg>
                         </button>
                    )}
                    <img 
                         src="/lite-logo.png" 
                         alt="Logo" 
                         style={{ width: '150px', height: '20px' }}
                    />
               </div>

               <h1 
                    className="text-2xl font-medium text-white cursor-pointer hover:text-gray-200 transition-colors" 
                    style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)' }}
                    onClick={() => navigate('/')}
                    title="Go to Home"
               >
                    AskFinanceTech
               </h1>

               <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {/* Last Refresh Time for Dashboard Pages */}
                    {showLastRefresh && (
                         <div 
                              style={{
                                   display: 'flex',
                                   alignItems: 'center',
                                   gap: '6px',
                                   padding: '6px 12px',
                                   backgroundColor: 'rgba(255, 255, 255, 0.08)',
                                   borderRadius: '6px',
                                   fontSize: '12px',
                                   color: 'rgba(255, 255, 255, 0.7)'
                              }}
                              title="Last data refresh time"
                         >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                   <circle cx="12" cy="12" r="10"></circle>
                                   <polyline points="12 6 12 12 16 14"></polyline>
                              </svg>
                              <span>Last refresh: {formatToEST(lastRefresh)}</span>
                         </div>
                    )}

                    {/* Reconciliation Button — always visible, no lock icon */}
                    <button 
                         onClick={() => navigate('/reconciliation') }
                         style={{
                              padding: '8px 16px',
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: 'white',
                              border: '1px solid rgba(255, 255, 255, 0.2)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '14px',
                              fontWeight: '500',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              transition: 'all 0.2s ease'
                         }}
                         onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
                         }}
                         onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                         }}
                         title={'Reconciliation Hub'}
                    >
                         <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                              <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                              <path d="M9 14l2 2 4-4"></path>
                         </svg>
                         Reconciliation
                    </button>

                    {/* User Management Button — always visible, locked if no admin permission */}
                    <button
                         onClick={() => hasJiraIntake ? navigate('/jira-intake') : requestAccess('jira_intake:submit')}
                         style={{
                              padding: '8px 16px',
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: hasJiraIntake ? 'white' : 'rgba(255, 255, 255, 0.5)',
                              border: '1px solid rgba(255, 255, 255, 0.2)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '14px',
                              fontWeight: '500',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              transition: 'all 0.2s ease'
                         }}
                         onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
                         }}
                         onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                         }}
                         title={hasJiraIntake ? 'Submit a Jira Request' : 'Request Jira intake access'}
                    >
                         {!hasJiraIntake && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                   <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                              </svg>
                         )}
                         {hasJiraIntake && (
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                   <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                   <polyline points="14 2 14 8 20 8"></polyline>
                                   <line x1="12" y1="18" x2="12" y2="12"></line>
                                   <line x1="9" y1="15" x2="15" y2="15"></line>
                              </svg>
                         )}
                         Jira Intake
                    </button>

                    {/* User Management Button — always visible, locked if no admin permission */}
                    <button
                         onClick={() => hasAnyAdmin ? navigate('/admin/users') : requestAccess('admin:assign_roles')}
                         style={{
                              padding: '8px 16px',
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: hasAnyAdmin ? 'white' : 'rgba(255, 255, 255, 0.5)',
                              border: '1px solid rgba(255, 255, 255, 0.2)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '14px',
                              fontWeight: '500',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              transition: 'all 0.2s ease'
                         }}
                         onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
                         }}
                         onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                         }}
                         title={hasAnyAdmin ? 'User Permission Management' : 'Request admin access'}
                    >
                         {!hasAnyAdmin && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                   <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                              </svg>
                         )}
                         {hasAnyAdmin && (
                         <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                              <circle cx="9" cy="7" r="4"></circle>
                              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                         </svg>
                         )}
                         Users
                    </button>

                    {/* Notification Bell — visible to admins with approve_requests */}
                    {hasApproveRequests && (
                    <button
                         onClick={toggleNotificationPanel}
                         style={{
                              position: 'relative',
                              padding: '8px',
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: 'white',
                              border: '1px solid rgba(255, 255, 255, 0.2)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                         }}
                         onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
                         }}
                         onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                         }}
                         title="Access Requests"
                    >
                         <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                         </svg>
                         {pendingCount > 0 && (
                              <span style={{
                                   position: 'absolute',
                                   top: 2,
                                   right: 2,
                                   minWidth: 16,
                                   height: 16,
                                   borderRadius: 8,
                                   background: '#f59e0b',
                                   color: '#fff',
                                   fontSize: 10,
                                   fontWeight: 700,
                                   display: 'flex',
                                   alignItems: 'center',
                                   justifyContent: 'center',
                                   padding: '0 4px',
                              }}>
                                   {pendingCount > 99 ? '99+' : pendingCount}
                              </span>
                         )}
                    </button>
                    )}

                    {/* New Chat Button */}
                    <button 
                         onClick={handleNewChat}
                         className="new-chat-btn"
                         style={{
                              padding: '8px 16px',
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: 'white',
                              border: '1px solid rgba(255, 255, 255, 0.2)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '14px',
                              fontWeight: '500',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              transition: 'all 0.2s ease'
                         }}
                         onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
                         }}
                         onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                         }}
                         title="Start a new conversation"
                    >
                         <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                         </svg>
                         New Chat
                    </button>

                    <div className="relative" ref={profileMenuRef}>
                         <div 
                              className="profile-circle cursor-pointer" 
                              title={user?.email || 'Profile'}
                              onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                         >
                              <span>{getInitials()}</span>
                         </div>

                         {isProfileMenuOpen && (
                              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 z-50">
                                   <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                                             {user?.firstName && user?.lastName 
                                                  ? `${user.firstName} ${user.lastName}` 
                                                  : user?.username || 'User'}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                             {user?.email}
                                        </p>
                                   </div>
                                   <button
                                        onClick={handleLogout}
                                        className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors flex items-center gap-2"
                                   >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                        </svg>
                                        Logout
                                   </button>
                              </div>
                         )}
                    </div>
               </div>
          </nav>
     );
};

export default TopNavbar;