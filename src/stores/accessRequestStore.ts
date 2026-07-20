/**
 * Access Request Store (Zustand)
 * 
 * Tracks which permissions the current user has pending requests for,
 * so the UI can show "Pending" instead of "Request Access".
 */

import { create } from 'zustand';
import { getMyPendingPermissions, submitAccessRequest } from '../services/accessRequestApi';

interface AccessRequestState {
    /** Permission strings the user currently has pending requests for */
    pendingPermissions: string[];
    /** Whether the store has been initialized */
    initialized: boolean;
    /** Loading state for submit */
    submitting: string | null;

    /** Fetch pending permissions from backend */
    fetchPending: () => Promise<void>;
    /** Submit a new request and update local state */
    requestAccess: (permission: string, reason?: string) => Promise<void>;
    /** Remove permissions from pending list that user now owns (called after permission refresh) */
    syncWithPermissions: (currentPermissions: string[]) => void;
    /** Reset state (on logout) */
    reset: () => void;
}

export const useAccessRequestStore = create<AccessRequestState>((set) => ({
    pendingPermissions: [],
    initialized: false,
    submitting: null,

    fetchPending: async () => {
        try {
            const permissions = await getMyPendingPermissions();
            set({ pendingPermissions: permissions, initialized: true });
        } catch {
            // Silently fail — user might not be authenticated yet
            set({ initialized: true });
        }
    },

    requestAccess: async (permission: string, reason?: string) => {
        set({ submitting: permission });
        try {
            await submitAccessRequest(permission, reason);
            set(state => ({
                pendingPermissions: [...state.pendingPermissions, permission],
                submitting: null,
            }));
        } catch (error: unknown) {
            set({ submitting: null });
            // If it's a duplicate, still add to pending list
            const axiosErr = error as { response?: { status?: number } };
            if (axiosErr.response?.status === 409) {
                set(state => ({
                    pendingPermissions: state.pendingPermissions.includes(permission)
                        ? state.pendingPermissions
                        : [...state.pendingPermissions, permission],
                }));
                return;
            }
            throw error;
        }
    },

    reset: () => set({ pendingPermissions: [], initialized: false, submitting: null }),

    syncWithPermissions: (currentPermissions: string[]) => set(state => ({
        pendingPermissions: state.pendingPermissions.filter(p => !currentPermissions.includes(p)),
    })),
}));
