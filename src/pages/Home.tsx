import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import LeftSidebar from '../components/LeftSidebar';
import ChatWindow from '../components/ChatWindow';
import TopNavbar from '../components/TopNavbar';
import LandingPage from './LandingPage';

const Home = () => {
    const [isLeftSidebarCollapsed, setIsLeftSidebarCollapsed] = useState(false);
    const location = useLocation();

    const isChatRoute = location.pathname === '/chat';

    // Auto-collapse sidebar on mobile
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth < 768) {
                setIsLeftSidebarCollapsed(true);
            }
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const toggleLeftSidebar = () => {
        setIsLeftSidebarCollapsed(!isLeftSidebarCollapsed);
    };

    const closeMobileSidebar = () => {
        if (window.innerWidth < 768) {
            setIsLeftSidebarCollapsed(true);
        }
    };

    return (
        <div className="app-container">
            <TopNavbar onToggleSidebar={toggleLeftSidebar} isLeftSidebarCollapsed={isLeftSidebarCollapsed} />
            <LeftSidebar 
                isCollapsed={isLeftSidebarCollapsed}
                onCloseMobile={closeMobileSidebar}
                showConversationHistory={isChatRoute}
            />
            <div className={`main-content ${isLeftSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
                {isChatRoute ? (
                    <ChatWindow isLeftSidebarCollapsed={isLeftSidebarCollapsed} />
                ) : (
                    <LandingPage />
                )}
            </div>
        </div>
    );
};

export default Home;
