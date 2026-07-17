import { useState } from 'react';
import LeftSidebar from '../components/LeftSidebar';
import ChatWindow from '../components/ChatWindow';
import TopNavbar from '../components/TopNavbar';
import { useAgentSelection } from '../hooks/useAgentSelection';

const Home = () => {
    const [isLeftSidebarCollapsed, setIsLeftSidebarCollapsed] = useState(false);
    const { selectedAgent, setSelectedAgent } = useAgentSelection();

    const toggleLeftSidebar = () => {
        setIsLeftSidebarCollapsed(!isLeftSidebarCollapsed);
    };

    return (
        <div className="app-container">
            <TopNavbar onToggleSidebar={toggleLeftSidebar} isLeftSidebarCollapsed={isLeftSidebarCollapsed} />
            <LeftSidebar 
                isCollapsed={isLeftSidebarCollapsed}
                selectedAgent={selectedAgent}
                onAgentChange={setSelectedAgent}
            />
            <div className={`main-content ${isLeftSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
                <ChatWindow 
                    isLeftSidebarCollapsed={isLeftSidebarCollapsed}
                    selectedAgent={selectedAgent}
                />
            </div>
        </div>
    );
};

export default Home;