/**
 * PlanProgress — Step-by-step plan execution display
 * 
 * Shows the AI's plan with real-time status updates for each step,
 * similar to GitHub Copilot's planning UI.
 */

import React, { useState } from 'react';
import type { PlanStep, StreamingState } from '../types';

interface PlanProgressProps {
    streamingState: StreamingState;
}

const PlanProgress: React.FC<PlanProgressProps> = ({ streamingState }) => {
    const { plan, reasoning, currentStepIndex, isStreaming } = streamingState;

    if (!plan || plan.length === 0) {
        if (isStreaming) {
            return (
                <div className="plan-progress-container animate-pulse">
                    <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                        <LoadingDots />
                        <span>Analyzing your question and creating a plan...</span>
                    </div>
                </div>
            );
        }
        return null;
    }

    return (
        <div className="plan-progress-container">
            {/* Plan header */}
            {reasoning && (
                <div className="plan-reasoning text-xs text-gray-500 dark:text-gray-400 mb-2 italic">
                    💡 {reasoning}
                </div>
            )}

            {/* Steps list */}
            <div className="plan-steps space-y-1">
                {plan.map((step, idx) => (
                    <StepItem
                        key={`${streamingState.planVersion}-${idx}`}
                        step={step}
                        isActive={currentStepIndex === idx}
                    />
                ))}
            </div>

            {/* Synthesis indicator */}
            {isStreaming && currentStepIndex === null && plan.every(s => s.status === 'completed' || s.status === 'failed') && (
                <div className="mt-2 flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                    <LoadingDots />
                    <span>Synthesizing final answer...</span>
                </div>
            )}

            {/* Replan indicator */}
            {streamingState.replans > 0 && (
                <div className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    🔄 Plan revised {streamingState.replans} time{streamingState.replans > 1 ? 's' : ''} based on findings
                </div>
            )}
        </div>
    );
};

// ============================================================================
// STEP ITEM — individual step with status icon and expandable result
// ============================================================================

interface StepItemProps {
    step: PlanStep;
    isActive: boolean;
}

const StepItem: React.FC<StepItemProps> = ({ step, isActive }) => {
    const [expanded, setExpanded] = useState(false);
    const hasResult = step.result || step.error;

    return (
        <div
            className={`step-item flex flex-col rounded px-2 py-1 transition-all duration-200 ${
                isActive ? 'bg-blue-50 dark:bg-blue-900/20' : ''
            }`}
        >
            <div
                className={`flex items-center gap-2 ${hasResult ? 'cursor-pointer' : ''}`}
                onClick={() => hasResult && setExpanded(!expanded)}
            >
                <StepStatusIcon status={step.status} isActive={isActive} />
                <span className={`text-sm flex-1 ${
                    step.status === 'completed' ? 'text-gray-700 dark:text-gray-300' :
                    step.status === 'failed' ? 'text-red-600 dark:text-red-400' :
                    step.status === 'in_progress' ? 'text-blue-700 dark:text-blue-300 font-medium' :
                    'text-gray-500 dark:text-gray-400'
                }`}>
                    {step.description}
                </span>
                {hasResult && (
                    <span className="text-xs text-gray-400">
                        {expanded ? '▼' : '▶'}
                    </span>
                )}
            </div>

            {/* Expanded result */}
            {expanded && hasResult && (
                <div className="ml-6 mt-1 text-xs text-gray-600 dark:text-gray-400 border-l-2 border-gray-200 dark:border-gray-700 pl-2 max-h-32 overflow-y-auto">
                    {step.error ? (
                        <span className="text-red-500">❌ {step.error}</span>
                    ) : (
                        <span>{step.result}</span>
                    )}
                </div>
            )}
        </div>
    );
};

// ============================================================================
// STATUS ICON — animated icons for each step state
// ============================================================================

interface StepStatusIconProps {
    status: PlanStep['status'];
    isActive: boolean;
}

const StepStatusIcon: React.FC<StepStatusIconProps> = ({ status, isActive }) => {
    switch (status) {
        case 'completed':
            return <span className="text-green-500 text-sm">✓</span>;
        case 'failed':
            return <span className="text-red-500 text-sm">✗</span>;
        case 'in_progress':
            return (
                <span className={`text-blue-500 text-sm ${isActive ? 'animate-spin' : ''}`}>
                    ⟳
                </span>
            );
        case 'skipped':
            return <span className="text-gray-400 text-sm">○</span>;
        case 'pending':
        default:
            return <span className="text-gray-300 dark:text-gray-600 text-sm">○</span>;
    }
};

// ============================================================================
// LOADING DOTS — animated ellipsis
// ============================================================================

const LoadingDots: React.FC = () => (
    <span className="inline-flex gap-0.5">
        <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: '300ms' }} />
    </span>
);

export default PlanProgress;
