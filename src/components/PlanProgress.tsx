/**
 * PlanProgress — Step-by-step plan execution display
 * 
 * Shows the AI's plan with real-time status updates for each step,
 * similar to GitHub Copilot's planning UI.
 */

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { PlanStep, StreamingState } from '../types';

interface PlanProgressProps {
    streamingState: StreamingState;
}

const PlanProgress: React.FC<PlanProgressProps> = ({ streamingState }) => {
    const { plan, reasoning, currentStepIndex, isStreaming } = streamingState;

    if (!plan || plan.length === 0) {
        if (isStreaming) {
            return (
                <div className="plan-progress-container">
                    <div className="plan-progress-loading">
                        <LoadingDots />
                        <span>Analyzing your question and creating a plan...</span>
                    </div>
                </div>
            );
        }
        return null;
    }

    const completedSteps = plan.filter(s => s.status === 'completed').length;
    const totalSteps = plan.length;

    return (
        <div className="plan-progress-container">
            {/* Plan header with progress bar */}
            <div className="plan-progress-header">
                <div className="plan-progress-title">
                    <span className="plan-progress-icon">📋</span>
                    <span>Execution Plan</span>
                    <span className="plan-progress-counter">{completedSteps}/{totalSteps}</span>
                </div>
                <div className="plan-progress-bar">
                    <div
                        className="plan-progress-bar-fill"
                        style={{ width: `${(completedSteps / totalSteps) * 100}%` }}
                    />
                </div>
            </div>

            {/* Reasoning */}
            {reasoning && (
                <div className="plan-reasoning">
                    💡 {reasoning}
                </div>
            )}

            {/* Steps list */}
            <div className="plan-steps">
                {plan.map((step, idx) => (
                    <StepItem
                        key={`${streamingState.planVersion}-${idx}`}
                        step={step}
                        stepNumber={idx + 1}
                        isActive={currentStepIndex === idx}
                    />
                ))}
            </div>

            {/* Synthesis indicator */}
            {isStreaming && currentStepIndex === null && plan.every(s => s.status === 'completed' || s.status === 'failed') && (
                <div className="plan-synthesizing">
                    <LoadingDots />
                    <span>Synthesizing final answer...</span>
                </div>
            )}

            {/* Replan indicator */}
            {streamingState.replans > 0 && (
                <div className="plan-replan-notice">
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
    stepNumber: number;
    isActive: boolean;
}

const StepItem: React.FC<StepItemProps> = ({ step, stepNumber, isActive }) => {
    const [expanded, setExpanded] = useState(false);
    const hasResult = step.result || step.error;

    const statusClass =
        step.status === 'completed' ? 'step-completed' :
        step.status === 'failed' ? 'step-failed' :
        step.status === 'in_progress' ? 'step-active' :
        step.status === 'skipped' ? 'step-skipped' :
        'step-pending';

    return (
        <div className={`step-item ${statusClass} ${isActive ? 'step-current' : ''}`}>
            <div
                className={`step-item-header ${hasResult ? 'step-clickable' : ''}`}
                onClick={() => hasResult && setExpanded(!expanded)}
            >
                <StepStatusIcon status={step.status} isActive={isActive} />
                <span className="step-number">#{stepNumber}</span>
                <span className="step-description">{step.description}</span>
                {step.toolHint && (
                    <span className="step-tool-badge">{step.toolHint}</span>
                )}
                {hasResult && (
                    <span className="step-expand-icon">
                        {expanded ? '▾' : '▸'}
                    </span>
                )}
            </div>

            {/* Expanded result with markdown rendering */}
            {expanded && hasResult && (
                <div className="step-result-panel">
                    {step.error ? (
                        <div className="step-error-content">❌ {step.error}</div>
                    ) : (
                        <div className="step-result-content">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{step.result || ''}</ReactMarkdown>
                        </div>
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
            return <span className="step-icon step-icon-done">✓</span>;
        case 'failed':
            return <span className="step-icon step-icon-error">✗</span>;
        case 'in_progress':
            return (
                <span className={`step-icon step-icon-running ${isActive ? 'animate-spin' : ''}`}>
                    ⟳
                </span>
            );
        case 'skipped':
            return <span className="step-icon step-icon-skipped">–</span>;
        case 'pending':
        default:
            return <span className="step-icon step-icon-pending">○</span>;
    }
};

// ============================================================================
// LOADING DOTS — animated ellipsis
// ============================================================================

const LoadingDots: React.FC = () => (
    <span className="loading-dots">
        <span className="loading-dot" style={{ animationDelay: '0ms' }} />
        <span className="loading-dot" style={{ animationDelay: '150ms' }} />
        <span className="loading-dot" style={{ animationDelay: '300ms' }} />
    </span>
);

export default PlanProgress;
