import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useConversationStore } from '../stores/conversationStore';
import { usePermission } from '../hooks/usePermission';
import { useNotificationStore } from '../stores/notificationStore';

interface TopNavbarProps {
     onNewChat?: () => void;
     onToggleSidebar?: () => void;
     isLeftSidebarCollapsed?: boolean;
}

const TopNavbar: React.FC<TopNavbarProps> = ({ onToggleSidebar, isLeftSidebarCollapsed }) => {
     const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
     const profileMenuRef = useRef<HTMLDivElement>(null);
     const navigate = useNavigate();
     const { user, logout } = useAuthStore();
     const { reset: resetConversations } = useConversationStore();
     const hasApproveRequests = usePermission('admin', 'approve_requests');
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
               fetchMyNotifications();
          }
     }, [hasApproveRequests, fetchNotificationCount, fetchMyNotifications]);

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
                              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                   <line x1="3" y1="12" x2="21" y2="12"></line>
                                   <line x1="3" y1="6" x2="21" y2="6"></line>
                                   <line x1="3" y1="18" x2="21" y2="18"></line>
                              </svg>
                         </button>
                    )}
                    <img 
                         src="/lite-logo.png" 
                         alt="Logo" 
                         className="navbar-logo"
                    />
               </div>

               <h1 
                    className="navbar-brand-title"
                    onClick={() => navigate('/')}
                    title="Go to Home"
               >
                    AskFinanceTech
               </h1>

               <div className="navbar-actions">
                    {/* Notification Bell */}
                    <button
                         onClick={() => toggleNotificationPanel(hasApproveRequests)}
                         className="navbar-icon-btn"
                         title={hasApproveRequests ? 'Access Requests' : 'My Access Requests'}
                    >
                         <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                         </svg>
                         {hasApproveRequests && pendingCount > 0 && (
                              <span className="navbar-badge navbar-badge-amber">
                                   {pendingCount > 99 ? '99+' : pendingCount}
                              </span>
                         )}
                         {!hasApproveRequests && unreadResolved > 0 && (
                              <span className="navbar-badge navbar-badge-purple">
                                   {unreadResolved > 99 ? '99+' : unreadResolved}
                              </span>
                         )}
                    </button>

                    {/* Profile Avatar */}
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