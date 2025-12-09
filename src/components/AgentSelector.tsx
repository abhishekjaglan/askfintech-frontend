/**
 * Agent Selector Component
 * Displays a list of available agents and allows switching between them
 */

import React from 'react';
import { getEnabledAgents } from '../types/agent.types';
import type { Agent } from '../types/agent.types';

interface AgentSelectorProps {
    selectedAgent: Agent;
    onAgentChange: (agent: Agent) => void;
}

export const AgentSelector: React.FC<AgentSelectorProps> = ({ 
    selectedAgent, 
    onAgentChange 
}) => {
    const enabledAgents = getEnabledAgents();

    return (
        <div className="agent-selector">
            {/* <div className="agent-selector-header">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    🤖 Select Agent
                </h3>
            </div> */}
            
            <div className="agent-list space-y-3">
                {enabledAgents.map((agent) => (
                    <button
                        key={agent.type}
                        onClick={() => onAgentChange(agent)}
                        className={`
                            w-full px-3 py-2.5 rounded-2xl transition-all duration-200
                            flex items-center gap-3 relative
                            ${selectedAgent.type === agent.type
                                ? 'bg-blue-50 dark:bg-blue-900/30 border-2 border-blue-500 shadow-sm'
                                : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                            }
                        `}
                        disabled={!agent.enabled}
                    >
                        {/* <span className="text-2xl flex-shrink-0">{agent.icon}</span> */}
                        <div className="flex-1 flex items-center justify-center gap-2">
                            <span className={`
                                font-medium text-sm
                                ${selectedAgent.type === agent.type
                                    ? 'text-blue-700 dark:text-blue-300'
                                    : 'text-gray-900 dark:text-gray-100'
                                }
                            `}>
                                {agent.name}
                            </span>
                            {selectedAgent.type === agent.type && (
                                <span className="text-blue-500 text-xs">✓</span>
                            )}
                        </div>
                    </button>
                ))}
                
                {/* GitHub Activity - Coming Soon */}
                <button
                    className="w-full px-3 py-2.5 rounded-2xl transition-all duration-200 flex items-center gap-3 relative bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 opacity-60 cursor-not-allowed"
                    disabled={true}
                >
                    <div className="flex-1 flex items-center justify-center gap-2">
                        <span className="font-medium text-sm text-gray-600 dark:text-gray-300">
                            GitHub Activity - Coming Soon
                        </span>
                    </div>
                </button>
            </div>
        </div>
    );
};
