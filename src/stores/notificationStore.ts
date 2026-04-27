/**
 * Notification Store (Zustand)
 * 
 * Manages the in-app notification bell state.
 * For admins: polls pending access request count.
 * Controls the slide-out notification panel visibility.
 */

import { create } from 'zustand';
import { getPendingCount, getPendingRequests, type AccessRequest } from '../services/accessRequestApi';

interface NotificationState {
    /** Number of pending access requests (admin only) */
    pendingCount: number;
    /** Cached pending requests for the panel */
    pendingRequests: AccessRequest[];
    /** Whether the notification panel is open */
    isOpen: boolean;
    /** Loading state */
    loading: boolean;

    /** Fetch pending count (lightweight, for badge polling) */
    fetchCount: () => Promise<void>;
    /** Fetch full pending requests (when panel opens) */
    fetchRequests: () => Promise<void>;
    /** Toggle panel open/close */
    togglePanel: () => void;
    /** Close panel */
    closePanel: () => void;
    /** Remove a request from the local list (after approve/reject) */
    removeRequest: (id: number) => void;
    /** Reset state */
    reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
    pendingCount: 0,
    pendingRequests: [],
    isOpen: false,
    loading: false,

    fetchCount: async () => {
        try {
            const count = await getPendingCount();
            set({ pendingCount: count });
        } catch {
            // Silently fail — user might not have admin permission
        }
    },

    fetchRequests: async () => {
        set({ loading: true });
        try {
            const requests = await getPendingRequests();
            set({ pendingRequests: requests, pendingCount: requests.length, loading: false });
        } catch {
            set({ loading: false });
        }
    },

    togglePanel: () => {
        const wasOpen = get().isOpen;
        set({ isOpen: !wasOpen });
        // Fetch requests when opening
        if (!wasOpen) {
            get().fetchRequests();
        }
    },

    closePanel: () => set({ isOpen: false }),

    removeRequest: (id: number) => set(state => ({
        pendingRequests: state.pendingRequests.filter(r => r.id !== id),
        pendingCount: Math.max(0, state.pendingCount - 1),
    })),

    reset: () => set({ pendingCount: 0, pendingRequests: [], isOpen: false, loading: false }),
}));
