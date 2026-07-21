import { create } from 'zustand';
import type { AppMode } from '../types';

const MODE_STORAGE_KEY = 'copilot-mode';

function readStoredMode(): AppMode {
    if (typeof window === 'undefined') return 'business';
    return window.localStorage.getItem(MODE_STORAGE_KEY) === 'developer' ? 'developer' : 'business';
}

interface ChatModeStore {
    appMode: AppMode;
    selectedDatasets: string[];
    allowWriteTools: boolean;
    setAppMode: (mode: AppMode) => void;
    setSelectedDatasets: (keys: string[]) => void;
    setAllowWriteTools: (allow: boolean) => void;
}

/**
 * Shared chat-mode state (Business|Developer toggle, selected datasets, Confluence write gate).
 * Lifted out of InputArea so it can be controlled from a top-of-page bar (ChatModeBar) while
 * InputArea itself only needs to know the message text and whether sending is currently blocked.
 */
export const useChatModeStore = create<ChatModeStore>((set) => ({
    appMode: readStoredMode(),
    selectedDatasets: [],
    allowWriteTools: false,
    setAppMode: (mode) => {
        window.localStorage.setItem(MODE_STORAGE_KEY, mode);
        set({ appMode: mode });
    },
    setSelectedDatasets: (keys) => set({ selectedDatasets: keys }),
    setAllowWriteTools: (allow) => set({ allowWriteTools: allow })
}));
