/**
 * Agent Selection Hook
 * Manages the currently selected RAG agent with localStorage persistence
 */

import { useState } from 'react';
import { AgentType, getDefaultAgent, getAgentByType } from '../types/agent.types';
import type { Agent } from '../types/agent.types';

const STORAGE_KEY = 'selected-agent';

/**
 * Hook for managing agent selection
 */
export function useAgentSelection() {
    const [selectedAgent, setSelectedAgentState] = useState<Agent>(() => {
        // Initialize from localStorage or default
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            try {
                const agentType = stored as AgentType;
                const agent = getAgentByType(agentType);
                if (agent && agent.enabled) {
                    return agent;
                }
            } catch (error) {
                console.error('Error loading agent from localStorage:', error);
            }
        }
        return getDefaultAgent();
    });

    /**
     * Set selected agent and persist to localStorage
     */
    const setSelectedAgent = (agent: Agent) => {
        if (!agent.enabled) {
            console.warn(`Cannot select disabled agent: ${agent.name}`);
            return;
        }
        
        setSelectedAgentState(agent);
        localStorage.setItem(STORAGE_KEY, agent.type);
    };

    /**
     * Set selected agent by type
     */
    const setSelectedAgentByType = (type: AgentType) => {
        const agent = getAgentByType(type);
        if (agent) {
            setSelectedAgent(agent);
        } else {
            console.error(`Agent not found: ${type}`);
        }
    };

    /**
     * Reset to default agent
     */
    const resetToDefault = () => {
        const defaultAgent = getDefaultAgent();
        setSelectedAgent(defaultAgent);
    };

    return {
        selectedAgent,
        setSelectedAgent,
        setSelectedAgentByType,
        resetToDefault
    };
}
