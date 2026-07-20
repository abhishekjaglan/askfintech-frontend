import React from 'react';

interface PlanProgressHeaderProps {
    completedSteps: number;
    totalSteps: number;
    reasoning?: string;
}

const PlanProgressHeader: React.FC<PlanProgressHeaderProps> = ({
    completedSteps,
    totalSteps,
    reasoning
}) => {
    const progressPercent = totalSteps > 0
        ? Math.max(0, Math.min(100, (completedSteps / totalSteps) * 100))
        : 0;

    return (
        <div className="plan-progress-header-block">
            <div className="plan-progress-title">
                <span className="plan-progress-icon" aria-hidden="true">📋</span>
                <span>Execution plan</span>
                <span className="plan-progress-counter">{completedSteps}/{totalSteps}</span>
            </div>
            <div className="plan-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressPercent)}>
                <div
                    className="plan-progress-bar-fill"
                    style={{ width: `${progressPercent}%` }}
                />
            </div>
            {reasoning && (
                <p className="plan-reasoning">{reasoning}</p>
            )}
        </div>
    );
};

export default PlanProgressHeader;
