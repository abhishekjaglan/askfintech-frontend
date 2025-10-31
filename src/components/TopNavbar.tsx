import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { useAuthStore } from '../stores/authStore';

interface TopNavbarProps {
     onNewChat?: () => void;
     onToggleSidebar?: () => void;
     isLeftSidebarCollapsed?: boolean;
}

const TopNavbar: React.FC<TopNavbarProps> = ({ onToggleSidebar, isLeftSidebarCollapsed }) => {
     const { theme, toggleTheme } = useTheme();
     const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
     const profileMenuRef = useRef<HTMLDivElement>(null);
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
                    <h1 className="navbar-title">FinTech-Bot</h1>
               </div>

               <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button onClick={toggleTheme} className="theme-toggle" aria-label="Toggle theme" title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
                         {theme === 'light' ? (
                              <svg className="theme-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                              </svg>
                         ) : (
                              <svg className="theme-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                              </svg>
                         )}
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