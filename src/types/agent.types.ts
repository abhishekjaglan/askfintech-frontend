/**
 * Frontend Agent Types
 * Defines available RAG agents and their configurations for the UI
 */

/**
 * Available agent types (must match backend AgentType enum)
 */
export const AgentType = {
    CONFLUENCE: 'confluence',
    MONTH_END_CLOSE: 'month_end_close',
    MANUAL_JOURNAL_ENTRIES: 'manual_journal_entries',
    GITHUB_ACTIVITY: 'github_activity',
    MISC_MCP: 'misc_mcp'
} as const;

export type AgentType = typeof AgentType[keyof typeof AgentType];

/**
 * Agent configuration for UI display
 */
export interface Agent {
    type: AgentType;
    name: string;
    description: string;
    icon: string;
    category: 'documentation' | 'finance' | 'development';
    enabled: boolean;
    color: string; // For UI theming
}

/**
 * Agent configurations for the frontend
 */
export const AGENTS: Agent[] = [
    {
        type: AgentType.CONFLUENCE,
        name: 'Confluence Docs',
        description: 'Search through Confluence documentation and knowledge base',
        icon: '📚',
        category: 'documentation',
        enabled: true,
        color: 'blue'
    },
    {
        type: AgentType.MONTH_END_CLOSE,
        name: 'Month-End Close',
        description: 'Query month-end close tasks using natural language - converts questions to SQL',
        icon: '📊',
        category: 'finance',
        enabled: true,
        color: 'green'
    },
    {
        type: AgentType.MANUAL_JOURNAL_ENTRIES,
        name: 'Manual Journal Entries',
        description: 'Query manual journal entries using natural language - financial analysis via SQL',
        icon: '🏦',
        category: 'finance',
        enabled: false,
        color: 'teal'
    },
    {
        type: AgentType.GITHUB_ACTIVITY,
        name: 'GitHub Activity',
        description: 'Analyze GitHub commits, PRs, and activity (Coming soon)',
        icon: '💻',
        category: 'development',
        enabled: false,
        color: 'purple'
    },
    {
        type: AgentType.MISC_MCP,
        name: 'MCP Tools',
        description: 'Execute MCP server tools for GitHub code analysis and repository insights',
        icon: '🔧',
        category: 'development',
        enabled: true,
        color: 'orange'
    }
];

/**
 * Get agent configuration by type
 */
export function getAgentByType(type: AgentType): Agent | undefined {
    return AGENTS.find(agent => agent.type === type);
}

/**
 * Get enabled agents only
 */
export function getEnabledAgents(): Agent[] {
    return AGENTS.filter(agent => agent.enabled);
}

/**
 * Get default agent
 */
export function getDefaultAgent(): Agent {
    return AGENTS.find(agent => agent.type === AgentType.CONFLUENCE)!;
}
