/**
 * Finance Insights & Analytics Page
 *
 * Landing page for all reconciliation sources (MJE, ARCS, etc.)
 * Displays modular cards for each data source. Active sources navigate
 * to their dashboards; upcoming sources show "Coming Soon" badges.
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useAccessRequestStore } from '../stores/accessRequestStore';

/* ------------------------------------------------------------------ */
/*  Source card definitions                                            */
/* ------------------------------------------------------------------ */

interface ReconSource {
    id: string;
    name: string;
    description: string;
    icon: string;
    route: string;
    active: boolean;
    gradient: string;
    accentColor: string;
    /** Permission required to view this source, e.g. 'dashboard:mje' */
    requiredPermission?: string;
    /** Alternative permission that also grants access */
    altPermission?: string;
    /** Optional badge override (e.g. "In Progress"). Purely cosmetic — does NOT
     * affect clickability/navigation; that's controlled by `active` alone. */
    statusLabel?: string;
}

const RECON_SOURCES: ReconSource[] = [
    {
        id: 'mje',
        name: 'Manual Journal Entries',
        description:
            'Analyse MJE data across regions, departments, accounts and users. Includes KPI summaries, trend analysis, and an integrated AI chat for natural-language queries. Switch between NCR and CATM using the dataset toggle inside this view.',
        icon: '🏦',
        route: '/reconciliation/mje',
        active: true,
        gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
        accentColor: '#6366f1',
        requiredPermission: 'dashboard:mje',
    },
    {
        id: 'arcs',
        name: 'ARCS Post Close KPIs',
        description:
            'Track ARCS post-close KPI trends for Atleos (NCR) and CardTronics (CATM), including Key Callouts, current status, aging analysis, and workflow metrics.',
        icon: '📊',
        route: '/reconciliation/atr',
        active: true,
        gradient: 'linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)',
        accentColor: '#0ea5e9',
        requiredPermission: 'dashboard:atr',
    },
    {
        id: 'revpro',
        name: 'RevPro-GL Reconciliation',
        description:
            'Track RevPro (Zuora RevPro) to Oracle GL reconciliation status — status distribution by region and over time, out-of-balance amounts, and a full drilldown of every reconciliation record.',
        icon: '💱',
        route: '/reconciliation/revpro',
        active: true,
        statusLabel: 'In Progress',
        gradient: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
        accentColor: '#059669',
        requiredPermission: 'dashboard:revpro',
    },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

const Reconciliation: React.FC = () => {
    const navigate = useNavigate();
    const permissions = useAuthStore((state) => state.user?.permissions ?? []);
    const pendingPermissions = useAccessRequestStore(s => s.pendingPermissions);
    const requestAccess = useAccessRequestStore(s => s.requestAccess);
    const submitting = useAccessRequestStore(s => s.submitting);

    return (
        <div style={{ minHeight: '100vh', overflowY: 'auto', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)' }}>
            {/* ---- Top bar ---- */}
            <div
                style={{
                    background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)',
                    padding: '14px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    position: 'relative' as const,
                    flexWrap: 'wrap' as const,
                    gap: '8px',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <button
                        onClick={() => navigate('/')}
                        style={{
                            background: 'rgba(255,255,255,0.15)',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: 18,
                            padding: '6px 10px',
                            borderRadius: 8,
                            color: '#fff',
                            transition: 'background 0.15s',
                        }}
                        title="Back to Home"
                        onMouseEnter={(e) => {
                            (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)';
                        }}
                        onMouseLeave={(e) => {
                            (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)';
                        }}
                    >
                        ←
                    </button>
                    <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#fff', letterSpacing: -0.3 }}>
                        Finance Insights & Analytics
                    </h1>
                </div>
                {/* Centered Brand */}
                <h2
                    style={{
                        position: 'absolute',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        margin: 0,
                        fontSize: 20,
                        fontWeight: 500,
                        color: '#fff',
                        cursor: 'pointer',
                        transition: 'color 0.2s',
                    }}
                    onClick={() => navigate('/')}
                    title="Go to Home"
                    onMouseEnter={(e) => {
                        (e.currentTarget as HTMLHeadingElement).style.color = 'rgba(255,255,255,0.8)';
                    }}
                    onMouseLeave={(e) => {
                        (e.currentTarget as HTMLHeadingElement).style.color = '#fff';
                    }}
                >
                    AskFinanceTech
                </h2>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>
                    Select an analytics experience
                </div>
            </div>

            {/* ---- Source cards ---- */}
            <div
                style={{
                    maxWidth: 960,
                    margin: '48px auto 0',
                    padding: '0 16px',
                    display: 'grid',
                    gap: 28,
                }}
                className="recon-cards-grid"
            >
                {RECON_SOURCES.map((src) => {
                    const hasPermission = !src.requiredPermission
                        || permissions.includes(src.requiredPermission)
                        || (!!src.altPermission && permissions.includes(src.altPermission));
                    const isPending = src.requiredPermission ? pendingPermissions.includes(src.requiredPermission) : false;
                    const isSubmitting = src.requiredPermission ? submitting === src.requiredPermission : false;

                    return (
                        <SourceCard
                            key={src.id}
                            source={src}
                            locked={!hasPermission}
                            isPending={isPending}
                            isSubmitting={isSubmitting}
                            onClick={() => {
                                if (hasPermission && src.active) {
                                    navigate(src.route);
                                } else if (!hasPermission && src.requiredPermission) {
                                    requestAccess(src.requiredPermission);
                                }
                            }}
                        />
                    );
                })}
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/*  SourceCard                                                         */
/* ------------------------------------------------------------------ */

const SourceCard: React.FC<{ source: ReconSource; onClick: () => void; locked?: boolean; isPending?: boolean; isSubmitting?: boolean }> = ({ source, onClick, locked, isPending, isSubmitting }) => {
    const [hovered, setHovered] = React.useState(false);
    const isClickable = locked || source.active;

    return (
        <div
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            onClick={onClick}
            onKeyDown={(e) => e.key === 'Enter' && onClick()}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{
                position: 'relative',
                borderRadius: 16,
                background: '#ffffff',
                border: `1.5px solid ${locked ? '#d97706' : hovered && source.active ? source.accentColor : '#e5e7eb'}`,
                boxShadow: locked
                    ? '0 2px 8px rgba(217,119,6,0.15)'
                    : hovered && source.active
                    ? `0 8px 32px ${source.accentColor}25`
                    : '0 2px 8px rgba(0,0,0,0.04)',
                cursor: isClickable ? 'pointer' : 'default',
                transition: 'all 0.25s ease',
                transform: hovered && isClickable ? 'translateY(-4px)' : 'none',
                overflow: 'hidden',
            }}
        >
            {/* Centered lock overlay — content visible through light frosted glass */}
            {locked && (
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 3,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    backdropFilter: 'blur(2px)',
                    background: 'rgba(255,255,255,0.35)',
                    borderRadius: 16,
                }}>
                    <div style={{
                        background: 'rgba(255,255,255,0.95)',
                        borderRadius: 16,
                        padding: '20px 28px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 6,
                        boxShadow: '0 4px 20px rgba(217,119,6,0.2)',
                        border: '2px solid #fbbf24',
                    }}>
                        <div style={{
                            width: 44, height: 44, borderRadius: '50%',
                            background: '#fffbeb',
                            border: '2px solid #fbbf24',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#92400e' }}>
                            {isPending ? 'Request Pending' : isSubmitting ? 'Requesting...' : 'Request Access'}
                        </span>
                        {!isPending && !isSubmitting && (
                            <span style={{ fontSize: 11, color: '#b45309' }}>Click to request</span>
                        )}
                    </div>
                </div>
            )}
            {/* Gradient header strip */}
            <div style={{ height: 6, background: source.gradient }} />

            <div style={{ padding: '24px 28px 28px' }}>
                {/* Badge row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <span style={{ fontSize: 36 }}>{source.icon}</span>
                    {source.statusLabel ? (
                        <span
                            style={{
                                background: '#f1f5f9',
                                color: '#64748b',
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '3px 10px',
                                borderRadius: 20,
                                letterSpacing: 0.3,
                                textTransform: 'uppercase',
                            }}
                        >
                            {source.statusLabel}
                        </span>
                    ) : source.active ? (
                        <span
                            style={{
                                background: '#ecfdf5',
                                color: '#059669',
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '3px 10px',
                                borderRadius: 20,
                                letterSpacing: 0.3,
                                textTransform: 'uppercase',
                            }}
                        >
                            Active
                        </span>
                    ) : (
                        <span
                            style={{
                                background: '#f1f5f9',
                                color: '#64748b',
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '3px 10px',
                                borderRadius: 20,
                                letterSpacing: 0.3,
                                textTransform: 'uppercase',
                            }}
                        >
                            Coming Soon
                        </span>
                    )}
                </div>

                <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: '#1e293b' }}>{source.name}</h2>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#64748b' }}>{source.description}</p>

                {/* CTA */}
                {source.active && (
                    <div
                        style={{
                            marginTop: 20,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 13,
                            fontWeight: 600,
                            color: source.accentColor,
                        }}
                    >
                        Open Analysis
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12h14" />
                            <path d="M12 5l7 7-7 7" />
                        </svg>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Reconciliation;
