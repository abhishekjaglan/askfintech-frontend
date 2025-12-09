import { create } from 'zustand';
import api from '../services/api';

export interface Message {
  _id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  sources?: Array<{
    fileId?: string;
    fileName?: string;
    quote?: string;
  }>;
  agentType?: string;
  timestamp: Date;
  metadata?: {
    processingTimeMs?: number;
    tokens?: number;
    temperature?: number;
  };
}

export interface Conversation {
  _id: string;
  userId: string;
  title: string;
  isActive: boolean;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
  lastMessage?: {
    content: string;
    role: string;
    timestamp: Date;
  };
}

interface ConversationStore {
  // State
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Message[];
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;
  hasMore: boolean;
  currentOffset: number;

  // Actions
  fetchConversations: () => Promise<void>;
  createConversation: (title?: string) => Promise<Conversation>;
  selectConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  renameConversation: (id: string, title: string) => Promise<void>;
  addMessage: (message: Message) => void;
  loadMoreMessages: () => Promise<void>;
  clearActiveConversation: () => void;
  reset: () => void;
}

const MESSAGES_PER_PAGE = 50;

// Helper to persist active conversation ID
const getStoredConversationId = (): string | null => {
  return sessionStorage.getItem('activeConversationId');
};

const setStoredConversationId = (id: string | null): void => {
  if (id) {
    sessionStorage.setItem('activeConversationId', id);
  } else {
    sessionStorage.removeItem('activeConversationId');
  }
};

export const useConversationStore = create<ConversationStore>((set, get) => ({
  // Initial state
  conversations: [],
  activeConversationId: null,
  messages: [],
  isLoadingConversations: false,
  isLoadingMessages: false,
  hasMore: false,
  currentOffset: 0,

  // Fetch all conversations for the user
  fetchConversations: async () => {
    set({ isLoadingConversations: true });
    try {
      const response = await api.get('/conversations');
      if (response.data.success) {
        set({ 
          conversations: response.data.data,
          isLoadingConversations: false 
        });
      }
    } catch (error) {
      console.error('Error fetching conversations:', error);
      set({ isLoadingConversations: false });
    }
  },

  // Create a new conversation
  createConversation: async (title?: string) => {
    try {
      const response = await api.post('/conversations', { title });
      if (response.data.success) {
        const newConversation = response.data.data;
        set((state) => ({
          conversations: [newConversation, ...state.conversations],
          activeConversationId: newConversation._id,
          messages: [],
          currentOffset: 0,
          hasMore: false
        }));
        setStoredConversationId(newConversation._id);
        return newConversation;
      }
      throw new Error('Failed to create conversation');
    } catch (error) {
      console.error('Error creating conversation:', error);
      throw error;
    }
  },

  // Select a conversation and load its messages
  selectConversation: async (id: string) => {
    set({ 
      activeConversationId: id, 
      messages: [],
      currentOffset: 0,
      isLoadingMessages: true 
    });
    setStoredConversationId(id);

    try {
      const response = await api.get(`/conversations/${id}/messages`, {
        params: { limit: MESSAGES_PER_PAGE, offset: 0 }
      });

      if (response.data.success) {
        set({
          messages: response.data.data.messages.reverse(), // Reverse to show oldest first
          hasMore: response.data.data.pagination.hasMore,
          currentOffset: MESSAGES_PER_PAGE,
          isLoadingMessages: false
        });
      }
    } catch (error) {
      console.error('Error loading conversation messages:', error);
      set({ isLoadingMessages: false });
    }
  },

  // Delete a conversation
  deleteConversation: async (id: string) => {
    try {
      const response = await api.delete(`/conversations/${id}`);
      if (response.data.success) {
        set((state) => {
          const newConversations = state.conversations.filter((c) => c._id !== id);
          const wasActive = state.activeConversationId === id;

          return {
            conversations: newConversations,
            activeConversationId: wasActive ? null : state.activeConversationId,
            messages: wasActive ? [] : state.messages,
            currentOffset: wasActive ? 0 : state.currentOffset,
            hasMore: wasActive ? false : state.hasMore
          };
        });

        if (get().activeConversationId === id) {
          setStoredConversationId(null);
        }
      }
    } catch (error) {
      console.error('Error deleting conversation:', error);
      throw error;
    }
  },

  // Rename a conversation
  renameConversation: async (id: string, title: string) => {
    try {
      const response = await api.patch(`/conversations/${id}`, { title });
      if (response.data.success) {
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c._id === id ? { ...c, title } : c
          )
        }));
      }
    } catch (error) {
      console.error('Error renaming conversation:', error);
      throw error;
    }
  },

  // Add a message (optimistic update)
  addMessage: (message: Message) => {
    set((state) => ({
      messages: [...state.messages, message]
    }));

    // Update conversation list with new message count and last message
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c._id === message.conversationId
          ? {
              ...c,
              messageCount: c.messageCount + 1,
              lastMessage: {
                content: message.content,
                role: message.role,
                timestamp: message.timestamp
              },
              updatedAt: message.timestamp
            }
          : c
      )
    }));
  },

  // Load more messages (pagination)
  loadMoreMessages: async () => {
    const { activeConversationId, currentOffset, hasMore, isLoadingMessages } = get();

    if (!activeConversationId || !hasMore || isLoadingMessages) return;

    set({ isLoadingMessages: true });

    try {
      const response = await api.get(`/conversations/${activeConversationId}/messages`, {
        params: { limit: MESSAGES_PER_PAGE, offset: currentOffset }
      });

      if (response.data.success) {
        const olderMessages = response.data.data.messages.reverse();
        set((state) => ({
          messages: [...olderMessages, ...state.messages], // Prepend older messages
          hasMore: response.data.data.pagination.hasMore,
          currentOffset: state.currentOffset + MESSAGES_PER_PAGE,
          isLoadingMessages: false
        }));
      }
    } catch (error) {
      console.error('Error loading more messages:', error);
      set({ isLoadingMessages: false });
    }
  },

  // Clear active conversation
  clearActiveConversation: () => {
    set({
      activeConversationId: null,
      messages: [],
      currentOffset: 0,
      hasMore: false
    });
    setStoredConversationId(null);
  },

  // Reset store (on logout)
  reset: () => {
    set({
      conversations: [],
      activeConversationId: null,
      messages: [],
      isLoadingConversations: false,
      isLoadingMessages: false,
      hasMore: false,
      currentOffset: 0
    });
    setStoredConversationId(null);
  }
}));
