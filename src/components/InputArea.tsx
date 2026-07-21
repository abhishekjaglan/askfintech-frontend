import { useRef, useState } from 'react';
import type { InputAreaProps } from '../types';
import { useChatModeStore } from '../stores/chatModeStore';

const InputArea: React.FC<InputAreaProps> = ({ onSendMessage, disabled = false }) => {
     const [input, setInput] = useState('');
     const appMode = useChatModeStore((s) => s.appMode);
     const selectedDatasets = useChatModeStore((s) => s.selectedDatasets);
     const textareaRef = useRef<HTMLTextAreaElement>(null);

     // Business mode always requires >=1 dataset — mirrors the backend's hard 400 pre-stream
     // validation exactly (one rule, enforced twice, not two different rules). Mode/dataset/write
     // controls now live in ChatModeBar at the top of the page; this panel only composes/sends.
     const requiresDataset = appMode === 'business' && selectedDatasets.length === 0;
     const sendBlocked = disabled || requiresDataset;

     const handleSend = () => {
          if (input.trim() && !sendBlocked) {
               onSendMessage(input);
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
               <div className={`chat-input-wrapper ${sendBlocked ? 'is-blocked' : ''}`}>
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
                         disabled={!input.trim() || sendBlocked}
                         className="chat-send-btn"
                         title={requiresDataset ? 'Select at least one dataset above to send' : 'Send message'}
                         type="button"
                    >
                         <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="22" y1="2" x2="11" y2="13" />
                              <polygon points="22 2 15 22 11 13 2 9 22 2" />
                         </svg>
                    </button>
               </div>
               <p className="chat-input-hint">
                    {requiresDataset ? (
                         <span className="chat-input-warning">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                   <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                                   <line x1="12" y1="9" x2="12" y2="13" />
                                   <line x1="12" y1="17" x2="12.01" y2="17" />
                              </svg>
                              Select at least one dataset above to ask a financial data question.
                         </span>
                    ) : (
                         <>Press <kbd>Enter</kbd> to send, <kbd>Shift+Enter</kbd> for new line</>
                    )}
               </p>
          </div>
     );
};

export default InputArea;

