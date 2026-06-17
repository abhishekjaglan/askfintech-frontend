/**
 * PlanProgress — Step-by-step plan execution display
 *
 * Shows the AI's plan with real-time status updates for each step,
 * similar to GitHub Copilot's planning UI.
 */

import React from 'react';
import type { StreamingState } from '../types';
import PlanProgressHeader from './planner/PlanProgressHeader';
import PlanStepItem from './planner/PlanStepItem';

interface PlanProgressProps {
    streamingState: StreamingState;
}

const PlanProgress: React.FC<PlanProgressProps> = ({ streamingState }) => {
    const { plan, reasoning, currentStepIndex, isStreaming, triage, clarification, approval, pausedReason } = streamingState;

    if (!plan || plan.length === 0) {
        if (pausedReason === 'clarification_required' && clarification) {
            return (
                <div className="plan-progress-container">
                    <div className="plan-replan-notice">❓ {clarification.prompt}</div>
                </div>
            );
        }
        if (pausedReason === 'approval_required' && approval) {
            return (
                <div className="plan-progress-container">
                    <div className="plan-replan-notice">🛑 {approval.prompt}</div>
                </div>
            );
        }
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
            {triage && (
                <div className="plan-triage-summary">
                    Strategy: <strong>{triage.strategy}</strong> · Complexity: <strong>{triage.complexity}</strong> · Domains: <strong>{triage.domains.join(', ')}</strong>
                </div>
            )}

            <PlanProgressHeader
                completedSteps={completedSteps}
                totalSteps={totalSteps}
                reasoning={reasoning}
            />

            <div className="plan-steps">
                {plan.map((step, idx) => (
                    <PlanStepItem
                        key={`${streamingState.planVersion}-${idx}`}
                        step={step}
                        stepNumber={idx + 1}
                        isActive={currentStepIndex === idx}
                    />
                ))}
            </div>

            {isStreaming && currentStepIndex === null && plan.every(s => s.status === 'completed' || s.status === 'failed') && (
                <div className="plan-synthesizing">
                    <LoadingDots />
                    <span>Synthesizing final answer...</span>
                </div>
            )}

            {streamingState.replans > 0 && (
                <div className="plan-replan-notice">
                    🔄 Plan revised {streamingState.replans} time{streamingState.replans > 1 ? 's' : ''} based on findings
                </div>
            )}

            {pausedReason === 'clarification_required' && clarification && (
                <div className="plan-replan-notice">
                    ❓ {clarification.prompt}
                </div>
            )}

            {pausedReason === 'approval_required' && approval && (
                <div className="plan-replan-notice">
                    🛑 {approval.prompt}
                </div>
            )}
        </div>
    );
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
