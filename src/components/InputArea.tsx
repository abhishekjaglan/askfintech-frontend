import { useRef, useState } from 'react';
import type { InputAreaProps } from '../types';
import DatasetPicker from './DatasetPicker';

const InputArea: React.FC<InputAreaProps> = ({ onSendMessage, disabled = false }) => {
     const [input, setInput] = useState('');
     const [analysisMode, setAnalysisMode] = useState<'auto' | 'fast' | 'deep'>('auto');
     const [allowWriteTools, setAllowWriteTools] = useState(false);
     const [selectedDatasets, setSelectedDatasets] = useState<string[]>([]);
     const textareaRef = useRef<HTMLTextAreaElement>(null);

     const handleSend = () => {
          if (input.trim()) {
               onSendMessage(input, { analysisMode, allowWriteTools, selectedDatasets });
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
                    <DatasetPicker selected={selectedDatasets} onChange={setSelectedDatasets} disabled={disabled} />
               </div>
               <div className="chat-input-wrapper">
                    <textarea
                         value={input}
                         onChange={(e) => setInput(e.target.value)}
                         onInput={handleInput}
                         onKeyDown={handleKeyPress}
                         className="chat-input-field"
                         placeholder="Ask across finance data, Confluence docs, and repository context..."
                         ref={textareaRef}
                         rows={1}
                         disabled={disabled}
                    />
                    <button
                         onClick={handleSend}
                         disabled={!input.trim() || disabled}
                         className="chat-send-btn"
                         title="Send message"
                         type="button"
                    >
                         <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="22" y1="2" x2="11" y2="13" />
                              <polygon points="22 2 15 22 11 13 2 9 22 2" />
                         </svg>
                    </button>
               </div>
               <p className="chat-input-hint">
                    Press <kbd>Enter</kbd> to send, <kbd>Shift+Enter</kbd> for new line
               </p>
          </div>
     );
};

export default InputArea;
