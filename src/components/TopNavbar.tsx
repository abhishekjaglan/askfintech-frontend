import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useConversationStore } from '../stores/conversationStore';
import { usePermission } from '../hooks/usePermission';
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
     const pendingCount = useNotificationStore(s => s.pendingCount);
     const unreadResolved = useNotificationStore(s => s.unreadResolved);
     const toggleNotificationPanel = useNotificationStore(s => s.togglePanel);
     const fetchNotificationCount = useNotificationStore(s => s.fetchCount);
     const fetchMyNotifications = useNotificationStore(s => s.fetchMyRequests);

     // Poll notification count for admins; load unread resolved for regular users
     useEffect(() => {
          if (hasApproveRequests) {
               fetchNotificationCount();
               const interval = setInterval(fetchNotificationCount, 60000);
               return () => clearInterval(interval);
          } else {
               // Non-admin: load request history once to compute unread badge
               fetchMyNotifications();
          }
     }, [hasApproveRequests, fetchNotificationCount, fetchMyNotifications]);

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
                         onClick={() => hasJiraIntake ? navigate('/jira-intake') : !isJiraPending ? requestAccess('jira_intake:submit') : undefined}
                         style={{
                              padding: '8px 16px',
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: hasJiraIntake ? 'white' : 'rgba(255, 255, 255, 0.5)',
                              border: isJiraPending ? '1px solid rgba(245, 158, 11, 0.6)' : '1px solid rgba(255, 255, 255, 0.2)',
                              borderRadius: '6px',
                              cursor: isJiraPending ? 'default' : 'pointer',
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
                         title={hasJiraIntake ? 'Submit a Jira Request' : isJiraPending ? 'Access request pending' : 'Request Jira intake access'}
                    >
                         {!hasJiraIntake && !isJiraPending && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                   <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                              </svg>
                         )}
                         {!hasJiraIntake && isJiraPending && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#f59e0b' }}>
                                   <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"/>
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
                         {isJiraPending && (
                              <span style={{
                                   fontSize: 10,
                                   fontWeight: 700,
                                   color: '#f59e0b',
                                   background: 'rgba(245,158,11,0.15)',
                                   borderRadius: 4,
                                   padding: '1px 5px',
                                   marginLeft: 2,
                              }}>
                                   PENDING
                              </span>
                         )}
                    </button>

                    {/* User Management Button — always visible, locked if no admin permission */}
                    <button
                         onClick={() => hasAnyAdmin ? navigate('/admin/users') : !isAdminPending ? requestAccess('admin:assign_roles') : undefined}
                         style={{
                              padding: '8px 16px',
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: hasAnyAdmin ? 'white' : 'rgba(255, 255, 255, 0.5)',
                              border: isAdminPending ? '1px solid rgba(245, 158, 11, 0.6)' : '1px solid rgba(255, 255, 255, 0.2)',
                              borderRadius: '6px',
                              cursor: isAdminPending ? 'default' : 'pointer',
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
                         title={hasAnyAdmin ? 'User Permission Management' : isAdminPending ? 'Access request pending' : 'Request admin access'}
                    >
                         {!hasAnyAdmin && !isAdminPending && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                   <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                              </svg>
                         )}
                         {!hasAnyAdmin && isAdminPending && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#f59e0b' }}>
                                   <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"/>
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
                         {isAdminPending && (
                              <span style={{
                                   fontSize: 10,
                                   fontWeight: 700,
                                   color: '#f59e0b',
                                   background: 'rgba(245,158,11,0.15)',
                                   borderRadius: 4,
                                   padding: '1px 5px',
                                   marginLeft: 2,
                              }}>
                                   PENDING
                              </span>
                         )}
                    </button>

                    {/* Notification Bell — visible to all authenticated users */}
                    <button
                         onClick={() => toggleNotificationPanel(hasApproveRequests)}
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
                         title={hasApproveRequests ? 'Access Requests' : 'My Access Requests'}
                    >
                         <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                         </svg>
                         {/* Admin badge: pending count; User badge: unread resolved */}
                         {hasApproveRequests && pendingCount > 0 && (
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
                         {!hasApproveRequests && unreadResolved > 0 && (
                              <span style={{
                                   position: 'absolute',
                                   top: 2,
                                   right: 2,
                                   minWidth: 16,
                                   height: 16,
                                   borderRadius: 8,
                                   background: '#7c3aed',
                                   color: '#fff',
                                   fontSize: 10,
                                   fontWeight: 700,
                                   display: 'flex',
                                   alignItems: 'center',
                                   justifyContent: 'center',
                                   padding: '0 4px',
                              }}>
                                   {unreadResolved > 99 ? '99+' : unreadResolved}
                              </span>
                         )}
                    </button>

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