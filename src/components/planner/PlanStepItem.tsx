import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { PlanStep, StepProgressEntry } from '../../types';

interface PlanStepItemProps {
    step: PlanStep;
    stepNumber: number;
    isActive: boolean;
}

const normalizePhaseLabel = (phase?: StepProgressEntry['phase']): string => {
    if (!phase) return 'event';
    return phase.replace('_', ' ');
};

const normalizeStepTypeLabel = (stepType: PlanStep['stepType']): string => {
    const aliases: Record<string, string> = {
        discovery: 'acquire',
        schema: 'acquire',
        domain_rules: 'analyze',
        value_validation: 'validate',
        query: 'analyze',
        verification: 'validate',
        synthesis: 'synthesize'
    };
    return aliases[stepType] || stepType;
};

const StepStatusIcon: React.FC<{ status: PlanStep['status']; isActive: boolean }> = ({ status, isActive }) => {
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

const PlanStepItem: React.FC<PlanStepItemProps> = ({ step, stepNumber, isActive }) => {
    const [expanded, setExpanded] = useState(false);
    const hasResult = Boolean(step.result || step.error);
    const hasTrace = Boolean(step.progressLog && step.progressLog.length > 0);
    const canExpand = hasResult || hasTrace;

    useEffect(() => {
        if (step.status === 'failed') {
            setExpanded(true);
        }
    }, [step.status]);

    const statusClass =
        step.status === 'completed' ? 'step-completed'
            : step.status === 'failed' ? 'step-failed'
                : step.status === 'in_progress' ? 'step-active'
                    : step.status === 'skipped' ? 'step-skipped'
                        : 'step-pending';

    return (
        <article className={`step-item ${statusClass} ${isActive ? 'step-current' : ''}`}>
            <div className="step-item-shell">
                <div className="step-main">
                    <StepStatusIcon status={step.status} isActive={isActive} />
                    <div className="step-content">
                        <div className="step-line">
                            <span className="step-number">#{stepNumber}</span>
                            <span className="step-description">{step.description}</span>
                        </div>
                        <div className="step-meta-badges">
                            <span className="step-type-badge">{normalizeStepTypeLabel(step.stepType)}</span>
                            {step.toolHint && <span className="step-tool-badge">{step.toolHint}</span>}
                            {step.outputKey && <span className="step-key-badge">key: {step.outputKey}</span>}
                        </div>
                        {step.latestProgress && (
                            <div className="step-progress-pill">
                                <span className="step-progress-phase">
                                    [{normalizePhaseLabel(step.latestProgress.phase)}]
                                </span>{' '}
                                <span className="step-progress-detail">{step.latestProgress.detail}</span>
                            </div>
                        )}
                    </div>
                </div>

                {canExpand && (
                    <button
                        type="button"
                        className="step-expand-toggle"
                        onClick={() => setExpanded(prev => !prev)}
                    >
                        {expanded ? 'Hide details' : 'Details'}
                    </button>
                )}
            </div>

            {expanded && (
                <div className="step-result-panel">
                    {step.error ? (
                        <div className="step-error-content">❌ {step.error}</div>
                    ) : step.result ? (
                        <div className="step-result-summary">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{step.result}</ReactMarkdown>
                        </div>
                    ) : null}

                    {hasTrace && (
                        <div className="step-trace">
                            <p className="step-trace-title">Execution trace</p>
                            <ul className="step-trace-list">
                                {(step.progressLog || []).map((entry, idx) => (
                                    <li className="step-trace-entry" key={`${entry.timestamp}-${idx}`}>
                                        <span className="step-trace-phase">
                                            {normalizePhaseLabel(entry.phase)}
                                        </span>
                                        <span className="step-trace-detail">{entry.detail}</span>
                                        {entry.toolName && (
                                            <span className="step-trace-chip">{entry.toolName}</span>
                                        )}
                                        {entry.outputKey && (
                                            <span className="step-trace-chip">key: {entry.outputKey}</span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </article>
    );
};

export default PlanStepItem;
