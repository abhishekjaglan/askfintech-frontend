export interface VisualizationConfig {
    type: 'bar' | 'line' | 'pie' | 'donut' | 'area';
    title: string;
    data: Record<string, unknown>[];
    xKey?: string;        // For bar/line charts: X-axis column
    yKey?: string;        // For bar/line charts: Y-axis column
    categoryKey?: string; // For pie/donut charts: category column
    valueKey?: string;    // For pie/donut charts: value column
    colors?: string[];
}

export interface DisplayMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    sessionId?: string;
    sources?: SourceReference[];
    visualization?: VisualizationConfig;
}

export interface SourceReference {
    fileId?: string;
    fileName?: string;
    quote?: string;
    startIndex?: number;
    endIndex?: number;
}

export interface BackendChatResponse {
    assistantResponse: string;
    updatedConversation: DisplayMessage[];
    sources?: SourceReference[];
    threadId?: string;
    visualization?: VisualizationConfig;
}

export interface User {
    id: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role: string;
    permissions: string[];
}

export interface AuthResponse {
    success: boolean;
    message?: string;
    data?: {
        user: User;
        token: string;
    };
}

export interface InputAreaProps {
    onSendMessage: (
        message: string,
        options?: { analysisMode?: AnalysisMode; allowWriteTools?: boolean; selectedDatasets?: string[]; mode?: AppMode }
    ) => void;
    disabled?: boolean;
}

export type AnalysisMode = 'auto' | 'fast' | 'deep';

/**
 * Mode-scoped orchestrator. 'business' -> constrained text-to-SQL DAG engine (requires >=1
 * selectedDatasets). 'developer' -> GitHub analysis / Confluence read+write / Confluence
 * knowledge-base search via a single bounded LLM tool-selection loop. Orthogonal to AnalysisMode
 * (which only controls ReAct-style effort/depth and is unrelated to which tool family is used).
 */
export type AppMode = 'business' | 'developer';

// ============================================================================
// DATASET PICKER — text-to-SQL DAG engine dataset selection
// ============================================================================

export interface DatasetOption {
    key: string;
    displayName: string;
    description: string;
}

// ============================================================================
// SSE STREAMING TYPES — for ReAct Planner-Executor
// ============================================================================

export type PlanStepStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
export type PlanStepType =
    | 'triage'
    | 'acquire'
    | 'analyze'
    | 'validate'
    | 'synthesize'
    | 'discovery'
    | 'schema'
    | 'domain_rules'
    | 'value_validation'
    | 'query'
    | 'verification'
    | 'synthesis';

export interface StepProgressEntry {
    detail: string;
    phase?: 'analysis' | 'tool_call' | 'tool_result' | 'memory_read' | 'memory_write' | 'replan' | 'triage' | 'clarification' | 'approval';
    toolName?: string;
    outputKey?: string;
    timestamp: string;
}

export interface PlanStep {
    index: number;
    description: string;
    stepType: PlanStepType;
    toolHint?: string;
    allowedTools?: string[];
    inputKeys?: string[];
    outputKey?: string;
    expectedOutput?: string;
    successCriteria?: string;
    status: PlanStepStatus;
    result?: string;
    error?: string;
    startedAt?: string;
    completedAt?: string;
    latestProgress?: StepProgressEntry;
    progressLog?: StepProgressEntry[];
}

export type SSEEventType =
    | 'triage_complete'
    | 'plan_created'
    | 'step_started'
    | 'step_progress'
    | 'step_completed'
    | 'step_failed'
    | 'clarification_required'
    | 'approval_required'
    | 'execution_paused'
    | 'replanning'
    | 'synthesizing'
    | 'complete'
    | 'error'
    | 'heartbeat'
    | 'dag_created'
    | 'node_started'
    | 'node_progress'
    | 'node_completed'
    | 'node_failed'
    | 'node_skipped';

export interface SSEEvent {
    type: SSEEventType;
    [key: string]: unknown;
}

export interface StreamingTriage {
    mode: AnalysisMode;
    strategy: 'direct' | 'compact' | 'deep';
    complexity: 'simple' | 'medium' | 'high';
    domains: Array<'github' | 'confluence' | 'data' | 'general'>;
}

export interface StreamingClarification {
    missingFields: string[];
    questions: Array<{ field: string; question: string; example?: string }>;
    prompt: string;
}

export interface StreamingApproval {
    actionType: 'confluence_write';
    tools: string[];
    reason: string;
    prompt: string;
}

// ============================================================================
// DAG STREAMING — text-to-SQL DAG engine (see backend shared/types/dag.types.ts)
// ============================================================================

export type DagNodeStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
export type DagNodeType = 'fetch_related_schema' | 'sql_query' | 'synthesize';

export interface DagNodeView {
    id: string;
    type: DagNodeType;
    description: string;
    dependsOn: string[];
    status: DagNodeStatus;
    attempt?: number;
    latestProgress?: string;
    error?: string;
    skippedReason?: string;
}

export interface StreamingState {
    isStreaming: boolean;
    plan: PlanStep[] | null;
    planVersion: number;
    currentStepIndex: number | null;
    reasoning?: string;
    replans: number;
    finalAnswer: string | null;
    error: string | null;
    triage?: StreamingTriage;
    clarification?: StreamingClarification;
    approval?: StreamingApproval;
    pausedReason?: 'clarification_required' | 'approval_required' | null;
    /** Present only for text-to-SQL DAG-engine requests (selectedDatasets was sent); null otherwise. */
    dagNodes: DagNodeView[] | null;
    dagReasoning?: string;
    metadata?: {
        totalSteps: number;
        completedSteps: number;
        failedSteps: number;
        replans: number;
        processingTimeMs: number;
        toolsUsed: string[];
        memoryKeys: string[];
    };
}
