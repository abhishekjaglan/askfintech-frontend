import { useState } from 'react';
import LeftSidebar from '../components/LeftSidebar';
import ChatWindow from '../components/ChatWindow';
import TopNavbar from '../components/TopNavbar';

const Home = () => {
    const [isLeftSidebarCollapsed, setIsLeftSidebarCollapsed] = useState(false);

    const toggleLeftSidebar = () => {
        setIsLeftSidebarCollapsed(!isLeftSidebarCollapsed);
    };

    return (
        <div className="app-container">
            <TopNavbar onToggleSidebar={toggleLeftSidebar} isLeftSidebarCollapsed={isLeftSidebarCollapsed} />
            <LeftSidebar 
                isCollapsed={isLeftSidebarCollapsed}
            />
            <div className={`main-content ${isLeftSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
                <ChatWindow 
                    isLeftSidebarCollapsed={isLeftSidebarCollapsed}
                />
            </div>
        </div>
    );
};

export default Home;
