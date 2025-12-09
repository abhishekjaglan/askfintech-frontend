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

     const handleMicClick = () => {
          console.log('Microphone clicked - Start voice recording');
          // Add voice recording functionality here
     };

     const handleFileAttach = () => {
          console.log('File attach clicked - Open file picker');
          // Add file attachment functionality here
          const input = document.createElement('input');
          input.type = 'file';
          input.multiple = true;
          input.accept = 'image/*,audio/*,video/*,.pdf,.doc,.docx,.txt';
          input.onchange = (e) => {
               const files = (e.target as HTMLInputElement).files;
               if (files) {
                    console.log('Selected files:', Array.from(files));
                    // Handle file upload here
               }
          };
          input.click();
     };

     const handleInput = () => {
          const textarea = textareaRef.current;
          if (textarea) {
               textarea.style.height = 'auto';
               textarea.style.height = `${textarea.scrollHeight}px`;
          }
     };

     const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
          if (e.key === 'Enter' && !e.shiftKey) {
               e.preventDefault();
               handleSend();
          }
     };

     return (
          <div className="input-area">
               <textarea value={input} onChange={(e) => setInput(e.target.value)} onInput={handleInput} onKeyDown={handleKeyPress} className="input-field" placeholder="Type your message..." ref={textareaRef} rows={1} disabled={disabled} />

               <div className="input-actions">
                    {/* <button onClick={handleFileAttach} className="input-action-btn file-attach-btn" title="Attach file" type="button" disabled={disabled}>
                         <svg className="input-action-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                         </svg>
                    </button>

                    <button onClick={handleMicClick} className="input-action-btn mic-btn" title="Voice message" type="button" disabled={disabled}>
                         <svg className="input-action-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                         </svg>
                    </button> */}

                    <button onClick={handleSend} disabled={!input.trim() || disabled} className="send-button" title="Send message" type="button">
                         <svg className="send-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                         </svg>
                    </button>
               </div>
          </div>
     );
};

export default InputArea;
