import React from 'react';
import { useChatModeStore } from '../stores/chatModeStore';
import DatasetPicker from './DatasetPicker';
import type { AppMode } from '../types';

interface ChatModeBarProps {
    disabled?: boolean;
}

const MODES: { value: AppMode; label: string }[] = [
    { value: 'business', label: 'Business' },
    { value: 'developer', label: 'Developer' }
];

/**
 * Sits at the top of the chat panel (below the global TopNavbar). Owns the Business|Developer
 * toggle, dataset selection, and the Confluence write-approval switch — kept out of the message
 * input area so that panel stays focused on just composing/sending a message.
 */
const ChatModeBar: React.FC<ChatModeBarProps> = ({ disabled = false }) => {
    const appMode = useChatModeStore((s) => s.appMode);
    const setAppMode = useChatModeStore((s) => s.setAppMode);
    const selectedDatasets = useChatModeStore((s) => s.selectedDatasets);
    const setSelectedDatasets = useChatModeStore((s) => s.setSelectedDatasets);
    const allowWriteTools = useChatModeStore((s) => s.allowWriteTools);
    const setAllowWriteTools = useChatModeStore((s) => s.setAllowWriteTools);

    const activeIndex = MODES.findIndex((m) => m.value === appMode);
    const requiresDataset = appMode === 'business' && selectedDatasets.length === 0;

    return (
        <div className="chat-mode-bar">
            <div className="chat-mode-bar-left">
                <div className="mode-toggle" role="tablist" aria-label="Assistant mode">
                    <span
                        className="mode-toggle-indicator"
                        style={{ transform: `translateX(${activeIndex * 100}%)` }}
                    />
                    {MODES.map((m) => (
                        <button
                            key={m.value}
                            type="button"
                            role="tab"
                            aria-selected={appMode === m.value}
                            className={`mode-toggle-option ${appMode === m.value ? 'is-active' : ''}`}
                            onClick={() => setAppMode(m.value)}
                            disabled={disabled}
                        >
                            {m.label}
                        </button>
                    ))}
                </div>

                {appMode === 'business' && requiresDataset && (
                    <span className="chat-mode-bar-required-tag">Dataset required</span>
                )}
            </div>

            <div className="chat-mode-bar-right">
                {appMode === 'business' && (
                    <DatasetPicker selected={selectedDatasets} onChange={setSelectedDatasets} disabled={disabled} />
                )}

                <label className="write-toggle" title="Allow the assistant to create or update Confluence pages">
                    <input
                        type="checkbox"
                        checked={allowWriteTools}
                        onChange={(e) => setAllowWriteTools(e.target.checked)}
                        disabled={disabled}
                    />
                    <span className="write-toggle-track">
                        <span className="write-toggle-thumb" />
                    </span>
                    <span className="write-toggle-label">Allow Confluence writes</span>
                </label>
            </div>
        </div>
    );
};

export default ChatModeBar;
