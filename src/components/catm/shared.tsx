/* eslint-disable react-refresh/only-export-components */

/**
 * Shared constants, helpers, and UI primitives for CATM dashboard cards.
 * Re-exports common utilities from MJE shared for consistency.
 */
import React from 'react';

// Re-export common utilities from MJE shared
export {
    PALETTE_GRADIENT,
    fmtUSD,
    fmtNum,
    fmtDate,
    KPICard,
    Section,
    Spinner,
    NoData,
    pillStyle,
    pillActive,
    pageBtnStyle,
    GranularityToggle,
} from '../mje/shared';

// -------------------------------------------------------------------
// CATM-specific Color Palette (emerald/teal theme)
// -------------------------------------------------------------------

export const CATM_PALETTE = [
    '#059669', '#0d9488', '#0891b2', '#0284c7', '#2563eb',
    '#4f46e5', '#7c3aed', '#9333ea', '#c026d3', '#db2777',
    '#e11d48', '#dc2626', '#ea580c', '#d97706', '#ca8a04',
];

export const CATM_GRADIENT_PAIRS: [string, string][] = [
    ['#059669', '#34d399'], // emerald
    ['#0d9488', '#2dd4bf'], // teal
    ['#0891b2', '#22d3ee'], // cyan
    ['#0284c7', '#38bdf8'], // sky
    ['#2563eb', '#60a5fa'], // blue
    ['#4f46e5', '#818cf8'], // indigo
    ['#7c3aed', '#a78bfa'], // violet
    ['#9333ea', '#c084fc'], // purple
    ['#c026d3', '#e879f9'], // fuchsia
    ['#db2777', '#f472b6'], // pink
];

// -------------------------------------------------------------------
// CATM-specific formatters
// -------------------------------------------------------------------

/**
 * Format currency with optional currency code (for multi-currency CATM data)
 */
export const fmtCurrency = (n: number | string, currency = 'USD') => {
    const v = Number(n);
    if (v == null || isNaN(v)) return `${currency} 0`;
    const abs = Math.abs(v);
    if (abs >= 1_000_000_000) return `${currency} ${(v / 1_000_000_000).toFixed(1)}B`;
    if (abs >= 1_000_000) return `${currency} ${(v / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${currency} ${(v / 1_000).toFixed(1)}K`;
    return `${currency} ${v.toFixed(0)}`;
};

/**
 * Format Oracle segment code for display
 */
export const fmtSegment = (segment: string | null): string => {
    if (!segment) return '—';
    return segment;
};

/**
 * Format accounting period (YYYYMM) to readable format
 */
export const fmtPeriod = (period: number | string | null | undefined): string => {
    if (period === null || period === undefined) return 'Unknown';
    const p = String(period);
    if (p === '' || p.toLowerCase() === 'null' || p.toLowerCase() === 'undefined') return 'Unknown';
    if (p.length !== 6) return p;
    const year = p.slice(0, 4);
    const month = p.slice(4, 6);
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthIdx = parseInt(month, 10) - 1;
    return `${monthNames[monthIdx] || month} ${year}`;
};

// -------------------------------------------------------------------
// CATM-specific UI primitives
// -------------------------------------------------------------------

/** CATM KPI Card with emerald gradient accent */
export const CATMKPICard: React.FC<{
    label: string;
    value: string;
    sub?: string;
    accent?: string;
    icon?: React.ReactNode;
}> = ({ label, value, sub, accent = '#059669', icon }) => (
    <div style={{
        background: `linear-gradient(135deg, ${accent}08 0%, ${accent}04 100%)`,
        borderRadius: 16,
        padding: '20px 24px',
        flex: '1 1 170px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
        border: '1px solid #e5e7eb',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        minWidth: 155,
        borderTop: `3px solid ${accent}`,
        transition: 'transform 0.2s, box-shadow 0.2s',
        position: 'relative' as const,
        overflow: 'hidden',
        textAlign: 'center',
    }}
        onMouseEnter={e => {
            (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-3px)';
            (e.currentTarget as HTMLDivElement).style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)';
        }}
        onMouseLeave={e => {
            (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
            (e.currentTarget as HTMLDivElement).style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)';
        }}
    >
        <div style={{
            position: 'absolute',
            top: -30,
            right: -30,
            width: 80,
            height: 80,
            borderRadius: '50%',
            background: `${accent}08`,
        }} />
        {icon && (
            <div style={{
                color: accent,
                marginBottom: 4,
            }}>
                {icon}
            </div>
        )}
        <div style={{
            fontSize: 11,
            color: '#6b7280',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: 0.8,
        }}>
            {label}
        </div>
        <div style={{
            fontSize: 30,
            fontWeight: 800,
            color: '#111827',
            lineHeight: 1.1,
            letterSpacing: -0.5,
        }}>
            {value}
        </div>
        {sub && (
            <div style={{
                fontSize: 11,
                color: '#94a3b8',
                lineHeight: 1.4,
                marginTop: 2,
            }}>
                {sub}
            </div>
        )}
    </div>
);

/** CATM Section wrapper with emerald accent */
export const CATMSection: React.FC<{
    title: string;
    subtitle?: string;
    children: React.ReactNode;
    style?: React.CSSProperties;
    full?: boolean;
    headerRight?: React.ReactNode;
}> = ({ title, subtitle, children, style, full, headerRight }) => (
    <div style={{
        background: '#ffffff',
        borderRadius: 16,
        padding: '24px 28px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)',
        border: '1px solid #e8eaed',
        gridColumn: full ? '1 / -1' : undefined,
        transition: 'box-shadow 0.2s',
        ...style,
    }}>
        <div style={{
            marginBottom: 18,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
        }}>
            <div>
                <h3 style={{
                    margin: 0,
                    fontSize: 15,
                    fontWeight: 700,
                    color: '#1e293b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                }}>
                    <span style={{
                        width: 4,
                        height: 20,
                        borderRadius: 3,
                        background: 'linear-gradient(180deg, #059669, #0d9488)',
                        display: 'inline-block',
                    }} />
                    {title}
                </h3>
                {subtitle && (
                    <p style={{
                        margin: '4px 0 0 12px',
                        fontSize: 12,
                        color: '#94a3b8',
                        fontWeight: 400,
                    }}>
                        {subtitle}
                    </p>
                )}
            </div>
            {headerRight && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {headerRight}
                </div>
            )}
        </div>
        {children}
    </div>
);

/** Segment badge for displaying Oracle segment codes */
export const SegmentBadge: React.FC<{
    segment: string;
    label?: string;
    color?: string;
}> = ({ segment, label, color = '#059669' }) => (
    <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        background: `${color}10`,
        border: `1px solid ${color}30`,
        borderRadius: 6,
        padding: '3px 8px',
        fontSize: 11,
        fontWeight: 600,
        color: color,
    }}>
        {label && <span style={{ color: '#6b7280', fontWeight: 500 }}>{label}:</span>}
        {segment}
    </span>
);
