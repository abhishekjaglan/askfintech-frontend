/**
 * Agent Selector Component
 * Displays a list of available agents and allows switching between them
 */

import React from 'react';
import { getEnabledAgents } from '../types/agent.types';
import type { Agent } from '../types/agent.types';
import { useAuthStore } from '../stores/authStore';
import { AGENT_PERMISSION_MAP } from '../hooks/usePermission';
import { useAccessRequestStore } from '../stores/accessRequestStore';

interface AgentSelectorProps {
    selectedAgent: Agent;
    onAgentChange: (agent: Agent) => void;
}

export const AgentSelector: React.FC<AgentSelectorProps> = ({ 
    selectedAgent, 
    onAgentChange 
}) => {
    const permissions = useAuthStore((state) => state.user?.permissions ?? []);
    const pendingPermissions = useAccessRequestStore(s => s.pendingPermissions);
    const requestAccess = useAccessRequestStore(s => s.requestAccess);
    const submitting = useAccessRequestStore(s => s.submitting);

    // Show all enabled agents — mark those without permission as locked
    const allAgents = getEnabledAgents();

    const handleAgentClick = (agent: Agent) => {
        const required = AGENT_PERMISSION_MAP[agent.type];
        const hasPermission = !required || permissions.includes(required);

        if (hasPermission) {
            onAgentChange(agent);
        } else if (required) {
            requestAccess(required);
        }
    };

    return (
        <div className="agent-selector">
            <div className="agent-list space-y-3">
                {allAgents.map((agent) => {
                    const required = AGENT_PERMISSION_MAP[agent.type];
                    const hasPermission = !required || permissions.includes(required);
                    const isPending = required ? pendingPermissions.includes(required) : false;
                    const isSubmitting = required ? submitting === required : false;

                    return (
                    <button
                        key={agent.type}
                        onClick={() => handleAgentClick(agent)}
                        className={`
                            w-full px-3 py-2.5 rounded-2xl transition-all duration-200
                            flex items-center gap-3 relative overflow-hidden
                            ${!hasPermission
                                ? 'border border-amber-200 dark:border-amber-800'
                                : selectedAgent.type === agent.type
                                ? 'bg-blue-50 dark:bg-blue-900/30 border-2 border-blue-500 shadow-sm'
                                : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                            }
                        `}
                        disabled={!agent.enabled || isSubmitting}
                        style={!hasPermission ? { background: 'rgba(255,251,235,0.85)', borderColor: '#fbbf24' } : undefined}
                    >
                        <div className="flex-1 flex items-center justify-center gap-2">
                            {!hasPermission && (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
                                    <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            )}
                            <span className={`
                                font-medium text-sm
                                ${!hasPermission
                                    ? 'text-amber-800 dark:text-amber-400'
                                    : selectedAgent.type === agent.type
                                    ? 'text-blue-700 dark:text-blue-300'
                                    : 'text-gray-900 dark:text-gray-100'
                                }
                            `}>
                                {agent.name}
                            </span>
                            {hasPermission && selectedAgent.type === agent.type && (
                                <span className="text-blue-500 text-xs">✓</span>
                            )}
                            {!hasPermission && (
                                <span className="text-xs font-semibold text-amber-600">
                                    {isPending ? 'Pending' : isSubmitting ? '...' : 'Request Access'}
                                </span>
                            )}
                        </div>
                    </button>
                    );
                })}
                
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
