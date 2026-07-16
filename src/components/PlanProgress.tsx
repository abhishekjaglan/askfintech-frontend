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
import DagNodeItem from './planner/DagNodeItem';

interface PlanProgressProps {
    streamingState: StreamingState;
}

const PlanProgress: React.FC<PlanProgressProps> = ({ streamingState }) => {
    const { plan, dagNodes, reasoning, dagReasoning, currentStepIndex, isStreaming, triage, clarification, approval, pausedReason } = streamingState;

    // Text-to-SQL DAG engine (selectedDatasets was sent) takes priority when present —
    // it's a mutually exclusive alternative to the linear `plan`, never both at once.
    if (dagNodes && dagNodes.length > 0) {
        const completedNodes = dagNodes.filter(n => n.status === 'completed').length;
        const stillWorking = dagNodes.some(n => n.status === 'pending' || n.status === 'running');

        return (
            <div className="plan-progress-container">
                <PlanProgressHeader
                    completedSteps={completedNodes}
                    totalSteps={dagNodes.length}
                    reasoning={dagReasoning}
                />

                <div className="plan-steps">
                    {dagNodes.map(node => (
                        <DagNodeItem key={node.id} node={node} />
                    ))}
                </div>

                {isStreaming && !stillWorking && (
                    <div className="plan-synthesizing">
                        <LoadingDots />
                        <span>Finalizing answer...</span>
                    </div>
                )}
            </div>
        );
    }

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
