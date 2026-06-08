import { useRef, useState } from 'react';
import type { InputAreaProps } from '../types';

const InputArea: React.FC<InputAreaProps> = ({ onSendMessage, disabled = false }) => {
     const [input, setInput] = useState('');
     const textareaRef = useRef<HTMLTextAreaElement>(null);

     const handleSend = () => {
          if (input.trim()) {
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
               <div className="chat-input-wrapper">
                    <textarea
                         value={input}
                         onChange={(e) => setInput(e.target.value)}
                         onInput={handleInput}
                         onKeyDown={handleKeyPress}
                         className="chat-input-field"
                         placeholder="Ask anything about your finance data..."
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
