/**
 * NotificationPanel
 * 
 * Slide-out panel from the right side, triggered by the bell icon in TopNavbar.
 * Shows pending access requests for admins, with quick approve/reject actions.
 * Shows request status for regular users.
 */

import React from 'react';
import { useNotificationStore } from '../stores/notificationStore';
import { useAuthStore } from '../stores/authStore';
import { approveAccessRequest, rejectAccessRequest, type AccessRequest } from '../services/accessRequestApi';

/** Module display labels + colors */
const MODULE_META: Record<string, { label: string; color: string; bg: string }> = {
    rag:         { label: 'RAG',         color: '#1d4ed8', bg: '#dbeafe' },
    dashboard:   { label: 'Dashboard',   color: '#7c3aed', bg: '#ede9fe' },
    text_to_sql: { label: 'Text-to-SQL', color: '#0d9488', bg: '#ccfbf1' },
    mcp:         { label: 'MCP',         color: '#c2410c', bg: '#ffedd5' },
    admin:       { label: 'Admin',       color: '#be123c', bg: '#ffe4e6' },
};

function formatPermission(permStr: string): { moduleBadge: React.ReactNode; featureLabel: string } {
    const [mod, ...rest] = permStr.split(':');
    const feature = rest.join(':').replace(/_/g, ' ');
    const meta = MODULE_META[mod] ?? { label: mod, color: '#374151', bg: '#f3f4f6' };
    return {
        moduleBadge: (
            <span style={{
                display: 'inline-block',
                padding: '2px 8px',
                borderRadius: 10,
                fontSize: 10,
                fontWeight: 700,
                background: meta.bg,
                color: meta.color,
            }}>
                {meta.label}
            </span>
        ),
        featureLabel: feature,
    };
}

function timeAgo(dateStr: string): string {
    // Postgres TIMESTAMP comes as "2026-04-28 10:25:47.655858" (no T, no Z).
    // Replace the space with 'T' and append 'Z' so JS Date parses it as UTC.
    let iso = dateStr;
    if (!iso.includes('T')) iso = iso.replace(' ', 'T');
    if (!iso.endsWith('Z') && !iso.match(/[+-]\d{2}:\d{2}$/)) iso += 'Z';
    const diff = Date.now() - new Date(iso).getTime();
    if (isNaN(diff)) return '';
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
}

const NotificationPanel: React.FC = () => {
    const isOpen = useNotificationStore(s => s.isOpen);
    const closePanel = useNotificationStore(s => s.closePanel);
    const pendingRequests = useNotificationStore(s => s.pendingRequests);
    const myRequests = useNotificationStore(s => s.myRequests);
    const loading = useNotificationStore(s => s.loading);
    const removeRequest = useNotificationStore(s => s.removeRequest);
    const fetchRequests = useNotificationStore(s => s.fetchRequests);
    const fetchMyRequests = useNotificationStore(s => s.fetchMyRequests);
    const hasApprovePermission = (useAuthStore(s => s.user?.permissions) ?? []).includes('admin:approve_requests');

    const [actionLoading, setActionLoading] = React.useState<string | null>(null);
    const [rejectingId, setRejectingId] = React.useState<number | null>(null);
    const [rejectNote, setRejectNote] = React.useState('');

    const handleApprove = async (req: AccessRequest) => {
        setActionLoading(`approve-${req.id}`);
        try {
            await approveAccessRequest(req.id);
            removeRequest(req.id);
        } catch {
            // Will show updated state on next fetch
        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async (req: AccessRequest) => {
        setActionLoading(`reject-${req.id}`);
        try {
            await rejectAccessRequest(req.id, rejectNote || undefined);
            removeRequest(req.id);
            setRejectingId(null);
            setRejectNote('');
        } catch {
            // Will show updated state on next fetch
        } finally {
            setActionLoading(null);
        }
    };

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                onClick={closePanel}
                style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(0,0,0,0.3)',
                    zIndex: 1100,
                    transition: 'opacity 0.2s',
                }}
            />

            {/* Panel */}
            <div
                style={{
                    position: 'fixed',
                    top: 0,
                    right: 0,
                    width: 400,
                    maxWidth: '100vw',
                    height: '100vh',
                    background: '#fff',
                    boxShadow: '-4px 0 24px rgba(0,0,0,0.12)',
                    zIndex: 1101,
                    display: 'flex',
                    flexDirection: 'column',
                    animation: 'slideInRight 0.2s ease-out',
                }}
            >
                {/* Header */}
                <div style={{
                    padding: '16px 20px',
                    borderBottom: '1px solid #e5e7eb',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'linear-gradient(135deg, #1e1b4b, #312e81)',
                    color: '#fff',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                            {hasApprovePermission ? 'Access Requests' : 'My Access Requests'}
                        </h2>
                        {hasApprovePermission && pendingRequests.length > 0 && (
                            <span style={{
                                background: '#f59e0b',
                                color: '#fff',
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 10,
                            }}>
                                {pendingRequests.length}
                            </span>
                        )}
                        {!hasApprovePermission && myRequests.length > 0 && (
                            <span style={{
                                background: 'rgba(255,255,255,0.2)',
                                color: '#fff',
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 10,
                            }}>
                                {myRequests.length}
                            </span>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button
                            onClick={() => hasApprovePermission ? fetchRequests() : fetchMyRequests()}
                            style={{
                                background: 'rgba(255,255,255,0.15)',
                                border: 'none',
                                color: '#fff',
                                cursor: 'pointer',
                                borderRadius: 6,
                                padding: '4px 8px',
                                fontSize: 14,
                            }}
                            title="Refresh"
                        >
                            ↻
                        </button>
                        <button
                            onClick={closePanel}
                            style={{
                                background: 'rgba(255,255,255,0.15)',
                                border: 'none',
                                color: '#fff',
                                cursor: 'pointer',
                                borderRadius: 6,
                                padding: '4px 8px',
                                fontSize: 16,
                            }}
                        >
                            ✕
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
                    {loading ? (
                        <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af' }}>
                            <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
                            Loading...
                        </div>
                    ) : !hasApprovePermission ? (
                        /* ---- User view: own request history ---- */
                        myRequests.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af' }}>
                                <div style={{ fontSize: 32, marginBottom: 8 }}>📋</div>
                                <p style={{ fontWeight: 600, fontSize: 14 }}>No requests yet</p>
                                <p style={{ fontSize: 12 }}>Request access to features using the lock icon.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {myRequests.map(req => {
                                    const { moduleBadge, featureLabel } = formatPermission(req.permission_string);
                                    let statusColor = '#f59e0b';
                                    let statusBg = '#fef3c7';
                                    let statusText = 'Pending';
                                    if (req.status === 'approved') {
                                        statusColor = '#059669'; statusBg = '#d1fae5'; statusText = 'Approved';
                                    } else if (req.status === 'rejected') {
                                        statusColor = '#dc2626'; statusBg = '#fee2e2'; statusText = 'Declined';
                                    }
                                    return (
                                        <div key={req.id} style={{
                                            background: '#fafbfc',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: 10,
                                            padding: 14,
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                    {moduleBadge}
                                                    <span style={{ fontSize: 13, fontWeight: 500, color: '#374151' }}>{featureLabel}</span>
                                                </div>
                                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                                                    <span style={{ fontSize: 11, color: '#9ca3af' }}>{timeAgo(req.created_at)}</span>
                                                    <span style={{
                                                        fontSize: 11, fontWeight: 700,
                                                        color: statusColor, background: statusBg,
                                                        borderRadius: 8, padding: '2px 10px',
                                                        textTransform: 'uppercase', letterSpacing: 0.5,
                                                    }}>{statusText}</span>
                                                </div>
                                            </div>
                                            {req.review_note && (
                                                <div style={{
                                                    fontSize: 12, color: '#6b7280',
                                                    background: '#f3f4f6', borderRadius: 6,
                                                    padding: '6px 10px', fontStyle: 'italic',
                                                }}>
                                                    Admin note: "{req.review_note}"
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )
                    ) : pendingRequests.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af' }}>
                            <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
                            <p style={{ fontWeight: 600, fontSize: 14 }}>All caught up!</p>
                            <p style={{ fontSize: 12 }}>No pending access requests.</p>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {pendingRequests.map(req => {
                                const { moduleBadge, featureLabel } = formatPermission(req.permission_string);
                                const isApproving = actionLoading === `approve-${req.id}`;
                                const isRejecting = actionLoading === `reject-${req.id}`;
                                const showRejectInput = rejectingId === req.id;


                                // Status badge color
                                let statusColor = '#f59e0b';
                                let statusBg = '#fef3c7';
                                let statusText = 'Pending';
                                if (req.status === 'approved') {
                                    statusColor = '#059669';
                                    statusBg = '#d1fae5';
                                    statusText = 'Approved';
                                } else if (req.status === 'rejected') {
                                    statusColor = '#dc2626';
                                    statusBg = '#fee2e2';
                                    statusText = 'Rejected';
                                }

                                return (
                                    <div
                                        key={req.id}
                                        style={{
                                            background: '#fafbfc',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: 10,
                                            padding: 14,
                                        }}
                                    >
                                        {/* Requester info + status badge */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                                            <div>
                                                <div style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>
                                                    {req.requester_name}
                                                </div>
                                                <div style={{ fontSize: 11, color: '#6b7280' }}>
                                                    {req.requester_email}
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                                                <span style={{ fontSize: 11, color: '#9ca3af', flexShrink: 0 }}>
                                                    {timeAgo(req.created_at)}
                                                </span>
                                                <span style={{
                                                    fontSize: 11,
                                                    fontWeight: 700,
                                                    color: statusColor,
                                                    background: statusBg,
                                                    borderRadius: 8,
                                                    padding: '2px 10px',
                                                    marginTop: 2,
                                                    textTransform: 'uppercase',
                                                    letterSpacing: 0.5,
                                                }}>
                                                    {statusText}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Permission */}
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                            {moduleBadge}
                                            <span style={{ fontSize: 13, fontWeight: 500, color: '#374151' }}>
                                                {featureLabel}
                                            </span>
                                        </div>

                                        {/* Reason */}
                                        {req.reason && (
                                            <div style={{
                                                fontSize: 12,
                                                color: '#6b7280',
                                                background: '#f3f4f6',
                                                borderRadius: 6,
                                                padding: '6px 10px',
                                                marginBottom: 10,
                                                fontStyle: 'italic',
                                            }}>
                                                "{req.reason}"
                                            </div>
                                        )}

                                        {/* Reject note input */}
                                        {showRejectInput && (
                                            <div style={{ marginBottom: 10 }}>
                                                <input
                                                    type="text"
                                                    value={rejectNote}
                                                    onChange={e => setRejectNote(e.target.value)}
                                                    placeholder="Reason for rejection (optional)"
                                                    style={{
                                                        width: '100%',
                                                        padding: '6px 10px',
                                                        borderRadius: 6,
                                                        border: '1px solid #d1d5db',
                                                        fontSize: 12,
                                                        outline: 'none',
                                                    }}
                                                    onKeyDown={e => e.key === 'Enter' && handleReject(req)}
                                                    autoFocus
                                                />
                                            </div>
                                        )}

                                        {/* Action buttons (admin only) */}
                                        {hasApprovePermission && (
                                            <div style={{ display: 'flex', gap: 8 }}>
                                                <button
                                                    onClick={() => handleApprove(req)}
                                                    disabled={isApproving || isRejecting}
                                                    style={{
                                                        flex: 1,
                                                        padding: '6px 12px',
                                                        borderRadius: 6,
                                                        border: 'none',
                                                        background: '#059669',
                                                        color: '#fff',
                                                        fontSize: 12,
                                                        fontWeight: 600,
                                                        cursor: isApproving ? 'wait' : 'pointer',
                                                        opacity: isApproving || isRejecting ? 0.6 : 1,
                                                        transition: 'opacity 0.15s',
                                                    }}
                                                >
                                                    {isApproving ? '...' : '✓ Approve'}
                                                </button>
                                                {showRejectInput ? (
                                                    <div style={{ display: 'flex', gap: 4, flex: 1 }}>
                                                        <button
                                                            onClick={() => handleReject(req)}
                                                            disabled={isRejecting}
                                                            style={{
                                                                flex: 1,
                                                                padding: '6px 12px',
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
                                                            {isRejecting ? '...' : 'Confirm'}
                                                        </button>
                                                        <button
                                                            onClick={() => { setRejectingId(null); setRejectNote(''); }}
                                                            style={{
                                                                padding: '6px 8px',
                                                                borderRadius: 6,
                                                                border: '1px solid #d1d5db',
                                                                background: '#fff',
                                                                color: '#6b7280',
                                                                fontSize: 12,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            ✕
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={() => setRejectingId(req.id)}
                                                        disabled={isApproving || isRejecting}
                                                        style={{
                                                            flex: 1,
                                                            padding: '6px 12px',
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
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Slide-in animation */}
            <style>{`
                @keyframes slideInRight {
                    from { transform: translateX(100%); }
                    to { transform: translateX(0); }
                }
            `}</style>
        </>
    );
};

export default NotificationPanel;
