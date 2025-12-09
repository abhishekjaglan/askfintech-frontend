export interface DisplayMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    sessionId?: string;
    agentType?: string; // Which agent handled this message
}

export interface SourceReference {
    fileId: string;
    fileName: string;
    quote: string;
    startIndex?: number;
    endIndex?: number;
}

export interface BackendChatResponse {
    assistantResponse: string;
    updatedConversation: DisplayMessage[];
    sources?: SourceReference[];
    threadId?: string;
}

export interface User {
    id: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role: string;
}

export interface AuthResponse {
    success: boolean;
    message?: string;
    data?: {
        user: User;
        token: string;
    };
}

export interface InputAreaProps {
    onSendMessage: (message: string) => void;
    disabled?: boolean;
}