import { useRef, useState } from 'react';
import type { AppMode, InputAreaProps } from '../types';
import DatasetPicker from './DatasetPicker';

const MODE_STORAGE_KEY = 'copilot-mode';

const InputArea: React.FC<InputAreaProps> = ({ onSendMessage, disabled = false }) => {
     const [input, setInput] = useState('');
     const [analysisMode, setAnalysisMode] = useState<'auto' | 'fast' | 'deep'>('auto');
     const [allowWriteTools, setAllowWriteTools] = useState(false);
     const [selectedDatasets, setSelectedDatasets] = useState<string[]>([]);
     const [appMode, setAppMode] = useState<AppMode>(
          () => ((localStorage.getItem(MODE_STORAGE_KEY) as AppMode | null) === 'developer' ? 'developer' : 'business')
     );
     const textareaRef = useRef<HTMLTextAreaElement>(null);

     const handleModeChange = (nextMode: AppMode) => {
          setAppMode(nextMode);
          localStorage.setItem(MODE_STORAGE_KEY, nextMode);
     };

     // Business mode always requires >=1 dataset — mirrors the backend's hard 400 pre-stream
     // validation exactly (one rule, enforced twice, not two different rules).
     const requiresDataset = appMode === 'business' && selectedDatasets.length === 0;

     const handleSend = () => {
          if (input.trim() && !requiresDataset) {
               onSendMessage(input, { analysisMode, allowWriteTools, selectedDatasets, mode: appMode });
               setInput('');
               if (textareaRef.current) {
                    textareaRef.current.style.height = 'auto';
               }
          }
     };

     const handleInput = () => {
          const textarea = textareaRef.current;
          if (textarea) {
               textarea.style.height = 'auto';
               textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
          }
     };

     const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
          if (e.key === 'Enter' && !e.shiftKey) {
               e.preventDefault();
               handleSend();
          }
     };

     return (
          <div className="chat-input-container">
               <div className="chat-input-controls">
                    <label className="chat-input-control-item">
                         <span>Mode</span>
                         <select
                              value={appMode}
                              onChange={(e) => handleModeChange(e.target.value as AppMode)}
                              disabled={disabled}
                         >
                              <option value="business">Business</option>
                              <option value="developer">Developer</option>
                         </select>
                    </label>
                    <label className="chat-input-control-item">
                         <span>Depth</span>
                         <select
                              value={analysisMode}
                              onChange={(e) => setAnalysisMode(e.target.value as 'auto' | 'fast' | 'deep')}
                              disabled={disabled}
                         >
                              <option value="auto">Auto</option>
                              <option value="fast">Fast</option>
                              <option value="deep">Deep</option>
                         </select>
                    </label>
                    <label className="chat-input-control-item">
                         <input
                              type="checkbox"
                              checked={allowWriteTools}
                              onChange={(e) => setAllowWriteTools(e.target.checked)}
                              disabled={disabled}
                         />
                         <span>Allow Confluence write actions</span>
                    </label>
                    {appMode === 'business' && (
                         <DatasetPicker selected={selectedDatasets} onChange={setSelectedDatasets} disabled={disabled} />
                    )}
               </div>
               <div className="chat-input-wrapper">
                    <textarea
                         value={input}
                         onChange={(e) => setInput(e.target.value)}
                         onInput={handleInput}
                         onKeyDown={handleKeyPress}
                         className="chat-input-field"
                         placeholder={appMode === 'business'
                              ? 'Ask a financial data question across the selected dataset(s)...'
                              : 'Ask about a GitHub repo, Confluence docs, or request analysis + publish...'}
                         ref={textareaRef}
                         rows={1}
                         disabled={disabled}
                    />
                    <button
                         onClick={handleSend}
                         disabled={!input.trim() || disabled || requiresDataset}
                         className="chat-send-btn"
                         title={requiresDataset ? 'Select at least one dataset to send a Business mode question' : 'Send message'}
                         type="button"
                    >
                         <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="22" y1="2" x2="11" y2="13" />
                              <polygon points="22 2 15 22 11 13 2 9 22 2" />
                         </svg>
                    </button>
               </div>
               <p className="chat-input-hint">
                    {requiresDataset
                         ? 'Select at least one dataset above to ask a financial data question.'
                         : (<>Press <kbd>Enter</kbd> to send, <kbd>Shift+Enter</kbd> for new line</>)}
               </p>
          </div>
     );
};

export default InputArea;

