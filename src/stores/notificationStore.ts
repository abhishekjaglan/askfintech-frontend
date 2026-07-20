/**
 * Notification Store (Zustand)
 *
 * Admin view  — polls pending access request count; approve/reject from panel.
 * User view   — shows own request history with status badges; unread badge for
 *               newly resolved (approved/rejected) requests since last panel open.
 *
 * "Unread resolved" count is tracked via a `lastSeenAt` timestamp in
 * localStorage so it survives page reloads within a session.
 */

import { create } from 'zustand';
import { getPendingCount, getPendingRequests, getMyRequests, type AccessRequest } from '../services/accessRequestApi';

const LAST_SEEN_KEY = 'notif_last_seen_at';

function getLastSeenAt(): number {
    const v = localStorage.getItem(LAST_SEEN_KEY);
    return v ? parseInt(v, 10) : 0;
}

function countUnreadResolved(requests: AccessRequest[], lastSeenAt: number): number {
    return requests.filter(r => {
        if (r.status !== 'approved' && r.status !== 'rejected') return false;
        if (!r.reviewed_at) return false;
        return new Date(r.reviewed_at).getTime() > lastSeenAt;
    }).length;
}

interface NotificationState {
    /** Number of pending access requests (admin only) */
    pendingCount: number;
    /** Cached pending requests for the panel (admin view) */
    pendingRequests: AccessRequest[];
    /** Current user's own request history (user view) */
    myRequests: AccessRequest[];
    /** Count of approved/rejected requests since last panel open (user view badge) */
    unreadResolved: number;
    /** Whether the notification panel is open */
    isOpen: boolean;
    /** Loading state */
    loading: boolean;

    /** Fetch pending count (lightweight, for badge polling) */
    fetchCount: () => Promise<void>;
    /** Fetch full pending requests (when admin panel opens) */
    fetchRequests: () => Promise<void>;
    /** Fetch own request history (when user panel opens) */
    fetchMyRequests: () => Promise<void>;
    /** Mark all resolved notifications as seen — zeroes unreadResolved */
    markSeen: () => void;
    /** Toggle panel open/close */
    togglePanel: (isAdmin: boolean) => void;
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
    myRequests: [],
    unreadResolved: 0,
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

    fetchMyRequests: async () => {
        set({ loading: true });
        try {
            const requests = await getMyRequests();
            const lastSeenAt = getLastSeenAt();
            const unreadResolved = countUnreadResolved(requests, lastSeenAt);
            set({ myRequests: requests, unreadResolved, loading: false });
        } catch {
            set({ loading: false });
        }
    },

    markSeen: () => {
        const now = Date.now();
        localStorage.setItem(LAST_SEEN_KEY, String(now));
        set({ unreadResolved: 0 });
    },

    togglePanel: (isAdmin: boolean) => {
        const wasOpen = get().isOpen;
        set({ isOpen: !wasOpen });
        if (!wasOpen) {
            if (isAdmin) {
                get().fetchRequests();
            } else {
                get().fetchMyRequests();
                get().markSeen();
            }
        }
    },

    closePanel: () => set({ isOpen: false }),

    removeRequest: (id: number) => set(state => ({
        pendingRequests: state.pendingRequests.filter(r => r.id !== id),
        pendingCount: Math.max(0, state.pendingCount - 1),
    })),

    reset: () => set({
        pendingCount: 0,
        pendingRequests: [],
        myRequests: [],
        unreadResolved: 0,
        isOpen: false,
        loading: false,
    }),
}));
