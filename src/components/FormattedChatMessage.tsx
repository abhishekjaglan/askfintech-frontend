import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Components } from 'react-markdown';
import DataVisualization from './DataVisualization';
import MarkdownChart from './MarkdownChart';
import type { ChartConfig } from './MarkdownChart';
import type { VisualizationConfig } from '../types';

interface FormattedChatMessageProps {
     content: string;
     visualization?: VisualizationConfig;
}

interface NodeChild {
     tagName?: string;
     properties?: {
          src?: string;
          alt?: string;
     };
}

interface NodeData {
     children?: NodeChild[];
}

const UniqueFormattedChatMessage: React.FC<FormattedChatMessageProps> = ({ content, visualization }) => {
     const customRenderers: Components = {
          p: ({ node, children }) => {
               const nodeData = node as NodeData;
               if (nodeData?.children?.[0] && nodeData.children[0].tagName === 'img') {
                    const image = nodeData.children[0];
                    return (
                         <div className="image-container my-3">
                              <img src={image.properties?.src} alt={image.properties?.alt || 'image'} className="max-w-full h-auto rounded-lg shadow-md" />
                         </div>
                    );
               }
               return <p className="formatted-paragraph">{children}</p>;
          },
          h1: ({ children }) => <h1 className="formatted-heading-1">{children}</h1>,
          h2: ({ children }) => <h2 className="formatted-heading-2">{children}</h2>,
          h3: ({ children }) => <h3 className="formatted-heading-3">{children}</h3>,
          h4: ({ children }) => <h4 className="formatted-heading-4">{children}</h4>,
          a: ({ href, children }) => (
               <a href={href} target="_blank" rel="noopener noreferrer" className="formatted-link">
                    {children}
               </a>
          ),
          ul: ({ children }) => <ul className="formatted-list formatted-unordered-list">{children}</ul>,
          ol: ({ children }) => <ol className="formatted-list formatted-ordered-list">{children}</ol>,
          li: ({ children }) => <li className="formatted-list-item">{children}</li>,
          code: ({ className, children }) => {
               const isInline = !className || !className.includes('language-');
               const match = /language-(\w+)/.exec(className || '');
               if (isInline) {
                    return <code className="formatted-inline-code">{children}</code>;
               }
               if (className === 'language-chart') {
                    const raw = String(children).replace(/\n$/, '');
                    try {
                         const parsed = JSON.parse(raw) as ChartConfig;
                         return <MarkdownChart config={parsed} />;
                    } catch {
                         // fall through to default code block
                    }
               }
               return (
                    <pre className="formatted-code-block">
                         <code className={`language-${match ? match[1] : 'text'} formatted-code-content`}>{children}</code>
                    </pre>
               );
          },
          strong: ({ children }) => <strong className="formatted-strong">{children}</strong>,
          em: ({ children }) => <em className="formatted-emphasis">{children}</em>,
          blockquote: ({ children }) => <blockquote className="formatted-blockquote">{children}</blockquote>,
          table: ({ children }) => (
               <div className="formatted-table-wrapper">
                    <table className="formatted-table">{children}</table>
               </div>
          ),
          thead: ({ children }) => <thead className="formatted-table-head">{children}</thead>,
          tbody: ({ children }) => <tbody className="formatted-table-body">{children}</tbody>,
          tr: ({ children }) => <tr className="formatted-table-row">{children}</tr>,
          th: ({ children }) => <th className="formatted-table-header">{children}</th>,
          td: ({ children }) => <td className="formatted-table-cell">{children}</td>,
          hr: () => <hr className="formatted-divider" />,
     };

     return (
          <div className="formatted-chat-message-wrapper">
               <ReactMarkdown remarkPlugins={[remarkGfm]} components={customRenderers}>{content}</ReactMarkdown>
               {visualization && <DataVisualization config={visualization} />}
          </div>
     );
};

export default UniqueFormattedChatMessage;
