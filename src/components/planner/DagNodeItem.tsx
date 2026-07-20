import React from 'react';
import type { DagNodeView } from '../../types';

interface DagNodeItemProps {
    node: DagNodeView;
}

const NODE_TYPE_LABELS: Record<DagNodeView['type'], string> = {
    sql_query: 'query',
    fetch_related_schema: 'related schema',
    synthesize: 'synthesize'
};

const DagNodeStatusIcon: React.FC<{ status: DagNodeView['status'] }> = ({ status }) => {
    switch (status) {
        case 'completed':
            return <span className="step-icon step-icon-done">✓</span>;
        case 'failed':
            return <span className="step-icon step-icon-error">✗</span>;
        case 'running':
            return <span className="step-icon step-icon-running animate-spin">⟳</span>;
        case 'skipped':
            return <span className="step-icon step-icon-skipped">–</span>;
        case 'pending':
        default:
            return <span className="step-icon step-icon-pending">○</span>;
    }
};

/**
 * Renders one DAG node (see PlanStepItem for the equivalent linear-plan
 * rendering). Nodes don't have a fixed sequence number — dependsOn is shown
 * instead, since independent nodes can run concurrently.
 */
const DagNodeItem: React.FC<DagNodeItemProps> = ({ node }) => {
    const statusClass =
        node.status === 'completed' ? 'step-completed'
            : node.status === 'failed' ? 'step-failed'
                : node.status === 'running' ? 'step-active'
                    : node.status === 'skipped' ? 'step-skipped'
                        : 'step-pending';

    return (
        <article className={`step-item ${statusClass}`}>
            <div className="step-item-shell">
                <div className="step-main">
                    <DagNodeStatusIcon status={node.status} />
                    <div className="step-content">
                        <div className="step-line">
                            <span className="step-description">{node.description}</span>
                        </div>
                        <div className="step-meta-badges">
                            <span className="step-type-badge">{NODE_TYPE_LABELS[node.type]}</span>
                            {node.dependsOn.length > 0 && (
                                <span className="step-key-badge">after: {node.dependsOn.join(', ')}</span>
                            )}
                            {node.attempt && node.attempt > 1 && (
                                <span className="step-tool-badge">attempt {node.attempt}</span>
                            )}
                        </div>
                        {node.latestProgress && node.status !== 'failed' && (
                            <div className="step-progress-pill">
                                <span className="step-progress-detail">{node.latestProgress}</span>
                            </div>
                        )}
                        {node.status === 'failed' && node.error && (
                            <div className="step-result-panel">
                                <div className="step-error-content">❌ {node.error}</div>
                            </div>
                        )}
                        {node.status === 'skipped' && node.skippedReason && (
                            <div className="step-progress-pill">
                                <span className="step-progress-detail">{node.skippedReason}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </article>
    );
};

export default DagNodeItem;
