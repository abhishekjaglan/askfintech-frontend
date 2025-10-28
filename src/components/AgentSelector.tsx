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
            <div className="agent-selector-header">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    🤖 Select Agent
                </h3>
            </div>
            
            <div className="agent-list space-y-1">
                {enabledAgents.map((agent) => (
                    <button
                        key={agent.type}
                        onClick={() => onAgentChange(agent)}
                        className={`
                            w-full text-left px-3 py-2.5 rounded-lg transition-all duration-200
                            flex items-start gap-3
                            ${selectedAgent.type === agent.type
                                ? 'bg-blue-50 dark:bg-blue-900/30 border-2 border-blue-500 shadow-sm'
                                : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                            }
                        `}
                        disabled={!agent.enabled}
                    >
                        <span className="text-2xl flex-shrink-0">{agent.icon}</span>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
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
                            <p className={`
                                text-xs mt-0.5 line-clamp-2
                                ${selectedAgent.type === agent.type
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-gray-500 dark:text-gray-400'
                                }
                            `}>
                                {agent.description}
                            </p>
                        </div>
                    </button>
                ))}
            </div>
            
            {/* Info about disabled agents */}
            <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-2">
                    <span>💻</span>
                    <span>GitHub Activity - Coming Soon</span>
                </div>
            </div>
        </div>
    );
};
