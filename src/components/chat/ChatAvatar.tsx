import React from 'react';

interface ChatAvatarProps {
    isUser: boolean;
    userInitials: string;
}

const ChatAvatar: React.FC<ChatAvatarProps> = ({ isUser, userInitials }) => {
    if (isUser) {
        return (
            <div className="chat-avatar chat-avatar-user">
                <span>{userInitials}</span>
            </div>
        );
    }

    return (
        <div className="chat-avatar chat-avatar-ai" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a7 7 0 0 1 7 7c0 2.38-1.19 4.47-3 5.74V17a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-2.26C6.19 13.47 5 11.38 5 9a7 7 0 0 1 7-7z" />
                <line x1="9" y1="21" x2="15" y2="21" />
            </svg>
        </div>
    );
};

export default ChatAvatar;
