export interface VisualizationConfig {
    type: 'bar' | 'line' | 'pie' | 'donut' | 'area';
    title: string;
    data: Record<string, any>[];
    xKey?: string;        // For bar/line charts: X-axis column
    yKey?: string;        // For bar/line charts: Y-axis column
    categoryKey?: string; // For pie/donut charts: category column
    valueKey?: string;    // For pie/donut charts: value column
    colors?: string[];
}

export interface DisplayMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    sessionId?: string;
    agentType?: string; // Which agent handled this message
    visualization?: VisualizationConfig;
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
    visualization?: VisualizationConfig;
}

export interface User {
    id: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role: string;
    permissions: string[];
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