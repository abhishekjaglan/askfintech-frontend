import axios from 'axios';
import type { BackendChatResponse, DisplayMessage, User, AuthResponse } from '../types';
import type { AgentType } from '../types/agent.types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

// Create axios instance with default config
const apiClient = axios.create({
    baseURL: `${API_BASE_URL}/api`,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add request interceptor to include auth token
apiClient.interceptors.request.use(
    (config) => {
        const token = sessionStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Add response interceptor for error handling
apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Token expired or invalid
            sessionStorage.removeItem('token');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default apiClient;

// Auth API Functions
export const loginUser = async (email: string, password: string): Promise<AuthResponse> => {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ 
            message: 'Login failed. Please check your credentials.' 
        }));
        throw new Error(errorData.message || 'Login failed');
    }

    return response.json();
};

export const signupUser = async (userData: {
    username: string;
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
}): Promise<AuthResponse> => {
    const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ 
            message: 'Signup failed. Please try again.' 
        }));
        throw new Error(errorData.message || 'Signup failed');
    }
    console.log("Signup response: ", response);

    return response.json();
};

export const getCurrentUser = async (token: string): Promise<User> => {
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
        },
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ 
            message: 'Failed to get user information.' 
        }));
        throw new Error(errorData.message || 'Authentication failed');
    }

    const responseData = await response.json();
    return responseData.data;
};

// Chat API Functions

export const sendMessageToBackend = async (
    newMessageText: string,
    agentType: AgentType,
    conversationId?: string,
    temperature: number = 0.7,
    maxTokens?: number
): Promise<BackendChatResponse & { conversationId?: string }> => {
    const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${sessionStorage.getItem('token')}`,
        },
        body: JSON.stringify({
            prompt: newMessageText,
            agentType,
            conversationId,
            temperature,
            maxTokens
        }),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ 
            message: 'Network response was not ok and error details could not be parsed.' 
        }));
        console.error('Error from backend:', errorData);
        throw new Error(errorData.message || 'Network response was not ok');
    }

    const responseData = await response.json();
    console.log("Response from backend (/chat): ", responseData); 
    
    if (!responseData.success || !responseData.data) {
        console.error("Invalid response structure from backend:", responseData);
        throw new Error("Invalid response structure from backend /chat.");
    }

    const { answer, sources, threadId, conversationId: returnedConversationId, visualization } = responseData.data;
    
    // Transform backend response to match frontend structure
    const transformedResponse: BackendChatResponse & { conversationId?: string } = {
        assistantResponse: answer,
        updatedConversation: [], // Frontend will manage conversation
        sources: sources || [],
        threadId: threadId,
        conversationId: returnedConversationId,
        visualization: visualization
    };
    
    console.log("Transformed response for frontend:", transformedResponse);
    return transformedResponse;
};

export const fetchAvailableAgents = async (): Promise<any[]> => {
    const response = await fetch(`${API_BASE_URL}/api/chat/agents`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ 
            message: 'Failed to fetch agents.' 
        }));
        console.error('Error fetching agents from backend:', errorData);
        throw new Error(errorData.message || 'Failed to fetch agents');
    }

    const responseData = await response.json();
    
    if (!responseData.success || !responseData.data) {
        console.error("Invalid agents response from backend:", responseData);
        throw new Error("Invalid agents response structure");
    }
    
    return responseData.data.agents;
};

async function fetchChatHistory(threadId: string): Promise<DisplayMessage[]> {
    const response = await fetch(`${API_BASE_URL}/api/chat/history/${threadId}`);
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ 
            message: 'Network response was not ok and error details could not be parsed.' 
        }));
        console.error('Error fetching history from backend:', errorData);
        throw new Error(errorData.message || 'Failed to fetch chat history');
    }
    
    const responseData = await response.json();
    
    if (!responseData.success || !responseData.data) {
        console.error("Invalid history response from backend:", responseData);
        throw new Error("Invalid history response structure");
    }
    
    // Transform ThreadMessage[] to DisplayMessage[]
    const messages: DisplayMessage[] = responseData.data.map((msg: any) => ({
        id: msg.id,
        role: msg.role,
        content: msg.content?.[0]?.text?.value || '',
        timestamp: new Date(msg.created_at * 1000).toISOString(),
        sessionId: threadId
    }));
    
    console.log("Fetched history from backend: ", messages);
    return messages;
}

export { fetchChatHistory };
