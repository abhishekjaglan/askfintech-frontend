/**
 * AccessRequestsPanel
 * 
 * Admin panel showing all pending access requests with approve/reject actions.
 * Used as a tab inside the UserManagement page.
 * Also shows recently reviewed requests.
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
    getPendingRequests,
    approveAccessRequest,
    rejectAccessRequest,
    type AccessRequest,
} from '../services/accessRequestApi';

/** Module display config */
const MODULE_META: Record<string, { label: string; color: string; bg: string }> = {
    rag:         { label: 'RAG',         color: '#1d4ed8', bg: '#dbeafe' },
    dashboard:   { label: 'Dashboard',   color: '#7c3aed', bg: '#ede9fe' },
    text_to_sql: { label: 'Text-to-SQL', color: '#0d9488', bg: '#ccfbf1' },
    mcp:         { label: 'MCP',         color: '#c2410c', bg: '#ffedd5' },
    admin:       { label: 'Admin',       color: '#be123c', bg: '#ffe4e6' },
};

function getModuleMeta(mod: string) {
    return MODULE_META[mod] ?? { label: mod, color: '#374151', bg: '#f3f4f6' };
}

function formatRelativeTime(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
}

const AccessRequestsPanel: React.FC = () => {
    const [requests, setRequests] = useState<AccessRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [rejectingId, setRejectingId] = useState<number | null>(null);
    const [rejectNote, setRejectNote] = useState('');
    const [approveNoteId, setApproveNoteId] = useState<number | null>(null);
    const [approveNote, setApproveNote] = useState('');

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const data = await getPendingRequests();
            setRequests(data);
            setError(null);
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to load requests';
            setError(msg);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    const handleApprove = async (req: AccessRequest) => {
        setActionLoading(`approve-${req.id}`);
        try {
            await approveAccessRequest(req.id, approveNote || undefined);
            setRequests(prev => prev.filter(r => r.id !== req.id));
            setApproveNoteId(null);
            setApproveNote('');
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to approve';
            setError(msg);
        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async (req: AccessRequest) => {
        setActionLoading(`reject-${req.id}`);
        try {
            await rejectAccessRequest(req.id, rejectNote || undefined);
            setRequests(prev => prev.filter(r => r.id !== req.id));
            setRejectingId(null);
            setRejectNote('');
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to reject';
            setError(msg);
        } finally {
            setActionLoading(null);
        }
    };

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: 48, color: '#9ca3af' }}>
                Loading access requests...
            </div>
        );
    }

    return (
        <div style={{ padding: '24px 28px' }}>
            {error && (
                <div style={{ background: '#fef2f2', color: '#991b1b', padding: '10px 16px', fontSize: 13, borderRadius: 8, marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    {error}
                    <button onClick={() => setError(null)} style={{ cursor: 'pointer', fontWeight: 600, background: 'none', border: 'none', color: '#991b1b' }}>✕</button>
                </div>
            )}

            {requests.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 48 }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
                    <p style={{ fontWeight: 600, fontSize: 16, color: '#374151', margin: 0 }}>No pending requests</p>
                    <p style={{ fontSize: 13, color: '#9ca3af', marginTop: 4 }}>All access requests have been reviewed.</p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {/* Summary header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ fontSize: 13, color: '#6b7280', fontWeight: 500 }}>
                            {requests.length} pending request{requests.length !== 1 ? 's' : ''}
                        </span>
                        <button
                            onClick={fetchData}
                            style={{
                                background: '#f3f4f6',
                                border: '1px solid #e5e7eb',
                                borderRadius: 6,
                                padding: '4px 12px',
                                fontSize: 12,
                                cursor: 'pointer',
                                color: '#374151',
                                fontWeight: 500,
                            }}
                        >
                            ↻ Refresh
                        </button>
                    </div>

                    {requests.map(req => {
                        const [mod, ...featureParts] = req.permission_string.split(':');
                        const feature = featureParts.join(':').replace(/_/g, ' ');
                        const meta = getModuleMeta(mod);
                        const isApproving = actionLoading === `approve-${req.id}`;
                        const isRejecting = actionLoading === `reject-${req.id}`;
                        const showRejectInput = rejectingId === req.id;
                        const showApproveInput = approveNoteId === req.id;

                        const initials = req.requester_name
                            .split(' ')
                            .map(w => w[0])
                            .join('')
                            .toUpperCase()
                            .slice(0, 2) || '??';

                        return (
                            <div
                                key={req.id}
                                style={{
                                    background: '#fff',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: 12,
                                    overflow: 'hidden',
                                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                                }}
                            >
                                <div style={{ padding: 16, display: 'flex', gap: 14 }}>
                                    {/* Avatar */}
                                    <div style={{
                                        width: 42, height: 42, borderRadius: '50%',
                                        background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                                        color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontWeight: 700, fontSize: 14, flexShrink: 0,
                                    }}>
                                        {initials}
                                    </div>

                                    {/* Content */}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        {/* Name row */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                                            <div>
                                                <span style={{ fontWeight: 600, fontSize: 14, color: '#111827' }}>
                                                    {req.requester_name}
                                                </span>
                                                <span style={{ fontSize: 12, color: '#9ca3af', marginLeft: 8 }}>
                                                    {req.requester_email}
                                                </span>
                                            </div>
                                            <span style={{ fontSize: 11, color: '#9ca3af', flexShrink: 0 }}>
                                                {formatRelativeTime(req.created_at)}
                                            </span>
                                        </div>

                                        {/* Permission badge */}
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                            <span style={{
                                                display: 'inline-block',
                                                padding: '3px 10px',
                                                borderRadius: 12,
                                                fontSize: 11,
                                                fontWeight: 700,
                                                background: meta.bg,
                                                color: meta.color,
                                            }}>
                                                {meta.label}
                                            </span>
                                            <span style={{ fontSize: 13, fontWeight: 500, color: '#374151' }}>
                                                {feature}
                                            </span>
                                        </div>

                                        {/* Reason */}
                                        {req.reason && (
                                            <div style={{
                                                fontSize: 12,
                                                color: '#6b7280',
                                                background: '#f9fafb',
                                                borderRadius: 6,
                                                padding: '8px 12px',
                                                marginBottom: 12,
                                                borderLeft: '3px solid #d1d5db',
                                            }}>
                                                {req.reason}
                                            </div>
                                        )}

                                        {/* Note inputs */}
                                        {showApproveInput && (
                                            <div style={{ marginBottom: 10 }}>
                                                <input
                                                    type="text"
                                                    value={approveNote}
                                                    onChange={e => setApproveNote(e.target.value)}
                                                    placeholder="Note (optional) — then click Confirm"
                                                    style={{
                                                        width: '100%',
                                                        padding: '6px 10px',
                                                        borderRadius: 6,
                                                        border: '1px solid #86efac',
                                                        fontSize: 12,
                                                        outline: 'none',
                                                    }}
                                                    onKeyDown={e => e.key === 'Enter' && handleApprove(req)}
                                                    autoFocus
                                                />
                                            </div>
                                        )}
                                        {showRejectInput && (
                                            <div style={{ marginBottom: 10 }}>
                                                <input
                                                    type="text"
                                                    value={rejectNote}
                                                    onChange={e => setRejectNote(e.target.value)}
                                                    placeholder="Reason for rejection (optional) — then click Confirm"
                                                    style={{
                                                        width: '100%',
                                                        padding: '6px 10px',
                                                        borderRadius: 6,
                                                        border: '1px solid #fca5a5',
                                                        fontSize: 12,
                                                        outline: 'none',
                                                    }}
                                                    onKeyDown={e => e.key === 'Enter' && handleReject(req)}
                                                    autoFocus
                                                />
                                            </div>
                                        )}

                                        {/* Action buttons */}
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            {showApproveInput ? (
                                                <div style={{ display: 'flex', gap: 6, flex: 1 }}>
                                                    <button
                                                        onClick={() => handleApprove(req)}
                                                        disabled={isApproving}
                                                        style={{
                                                            flex: 1,
                                                            padding: '7px 14px',
                                                            borderRadius: 6,
                                                            border: 'none',
                                                            background: '#059669',
                                                            color: '#fff',
                                                            fontSize: 12,
                                                            fontWeight: 600,
                                                            cursor: isApproving ? 'wait' : 'pointer',
                                                            opacity: isApproving ? 0.6 : 1,
                                                        }}
                                                    >
                                                        {isApproving ? '...' : '✓ Confirm Approve'}
                                                    </button>
                                                    <button
                                                        onClick={() => { setApproveNoteId(null); setApproveNote(''); }}
                                                        style={{
                                                            padding: '7px 10px',
                                                            borderRadius: 6,
                                                            border: '1px solid #d1d5db',
                                                            background: '#fff',
                                                            color: '#6b7280',
                                                            fontSize: 12,
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : showRejectInput ? (
                                                <div style={{ display: 'flex', gap: 6, flex: 1 }}>
                                                    <button
                                                        onClick={() => handleReject(req)}
                                                        disabled={isRejecting}
                                                        style={{
                                                            flex: 1,
                                                            padding: '7px 14px',
                                                            borderRadius: 6,
                                                            border: 'none',
                                                            background: '#dc2626',
                                                            color: '#fff',
                                                            fontSize: 12,
                                                            fontWeight: 600,
                                                            cursor: isRejecting ? 'wait' : 'pointer',
                                                            opacity: isRejecting ? 0.6 : 1,
                                                        }}
                                                    >
                                                        {isRejecting ? '...' : '✗ Confirm Reject'}
                                                    </button>
                                                    <button
                                                        onClick={() => { setRejectingId(null); setRejectNote(''); }}
                                                        style={{
                                                            padding: '7px 10px',
                                                            borderRadius: 6,
                                                            border: '1px solid #d1d5db',
                                                            background: '#fff',
                                                            color: '#6b7280',
                                                            fontSize: 12,
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <button
                                                        onClick={() => { setApproveNoteId(req.id); setRejectingId(null); }}
                                                        disabled={isApproving || isRejecting}
                                                        style={{
                                                            flex: 1,
                                                            padding: '7px 14px',
                                                            borderRadius: 6,
                                                            border: 'none',
                                                            background: '#059669',
                                                            color: '#fff',
                                                            fontSize: 12,
                                                            fontWeight: 600,
                                                            cursor: 'pointer',
                                                            opacity: isApproving || isRejecting ? 0.6 : 1,
                                                            transition: 'opacity 0.15s',
                                                        }}
                                                    >
                                                        ✓ Approve
                                                    </button>
                                                    <button
                                                        onClick={() => { setRejectingId(req.id); setApproveNoteId(null); }}
                                                        disabled={isApproving || isRejecting}
                                                        style={{
                                                            flex: 1,
                                                            padding: '7px 14px',
                                                            borderRadius: 6,
                                                            border: '1px solid #fca5a5',
                                                            background: '#fff',
                                                            color: '#dc2626',
                                                            fontSize: 12,
                                                            fontWeight: 600,
                                                            cursor: 'pointer',
                                                            opacity: isApproving || isRejecting ? 0.6 : 1,
                                                            transition: 'opacity 0.15s',
                                                        }}
                                                    >
                                                        ✗ Reject
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default AccessRequestsPanel;
