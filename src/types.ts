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
    onSendMessage: (message: string) => void;
    disabled?: boolean;
}

// ============================================================================
// SSE STREAMING TYPES — for ReAct Planner-Executor
// ============================================================================

export type PlanStepStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';

export interface PlanStep {
    index: number;
    description: string;
    toolHint?: string;
    status: PlanStepStatus;
    result?: string;
    error?: string;
    startedAt?: string;
    completedAt?: string;
}

export type SSEEventType =
    | 'plan_created'
    | 'step_started'
    | 'step_progress'
    | 'step_completed'
    | 'step_failed'
    | 'replanning'
    | 'synthesizing'
    | 'complete'
    | 'error'
    | 'heartbeat';

export interface SSEEvent {
    type: SSEEventType;
    [key: string]: unknown;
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
    metadata?: {
        totalSteps: number;
        completedSteps: number;
        failedSteps: number;
        replans: number;
        processingTimeMs: number;
        toolsUsed: string[];
    };
}
