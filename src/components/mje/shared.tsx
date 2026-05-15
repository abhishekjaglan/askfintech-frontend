/**
 * Shared constants, helpers, and UI primitives for MJE dashboard cards.
 */
import React from 'react';

// -------------------------------------------------------------------
// Color palettes
// -------------------------------------------------------------------

export const PALETTE_VIVID = [
    '#1e3a5f', '#0d9488', '#2563eb', '#b45309', '#0284c7',
    '#7c3aed', '#0f766e', '#be185d', '#1d4ed8', '#a16207',
    '#0891b2', '#6d28d9', '#047857', '#dc2626', '#0369a1',
    '#4338ca', '#15803d', '#9333ea', '#c2410c', '#0e7490',
    '#1e40af', '#059669', '#7e22ce', '#b91c1c', '#155e75',
];

export const PALETTE_GRADIENT: [string, string][] = [
    ['#1e3a5f', '#3b82f6'], ['#0d9488', '#2dd4bf'], ['#2563eb', '#93c5fd'],
    ['#b45309', '#fbbf24'], ['#0284c7', '#7dd3fc'], ['#7c3aed', '#c4b5fd'],
    ['#0f766e', '#5eead4'], ['#be185d', '#f9a8d4'], ['#1d4ed8', '#93c5fd'],
    ['#a16207', '#fde68a'], ['#0891b2', '#67e8f9'], ['#6d28d9', '#c4b5fd'],
    ['#047857', '#6ee7b7'], ['#dc2626', '#fca5a5'], ['#0369a1', '#7dd3fc'],
    ['#4338ca', '#a5b4fc'], ['#15803d', '#86efac'], ['#9333ea', '#d8b4fe'],
    ['#c2410c', '#fdba74'], ['#0e7490', '#67e8f9'], ['#1e40af', '#93c5fd'],
    ['#059669', '#6ee7b7'], ['#7e22ce', '#d8b4fe'], ['#b91c1c', '#fca5a5'],
    ['#155e75', '#67e8f9'],
];

// -------------------------------------------------------------------
// Formatters
// -------------------------------------------------------------------

export const fmtUSD = (n: number | string) => {
    const v = Number(n);
    if (v == null || isNaN(v)) return '$0';
    const abs = Math.abs(v);
    if (abs >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(1)}B`;
    if (abs >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
    return `$${v.toFixed(0)}`;
};

export const fmtNum = (n: number | string) => {
    const v = Number(n);
    return (v == null || isNaN(v)) ? '0' : v.toLocaleString();
};

/**
 * Format a period string (could be ISO date or datetime) to date-only.
 * Strips time components and returns YYYY-MM-DD.
 */
export const fmtDate = (p: string): string => {
    if (!p) return p;
    // If it's already just a date, return as-is
    if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
    // If it contains "T" or space (datetime), take date part
    const dateOnly = p.split('T')[0].split(' ')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return dateOnly;
    return p;
};

// -------------------------------------------------------------------
// Shared UI primitives
// -------------------------------------------------------------------

/** KPI Card with gradient accent — centered layout */
export const KPICard: React.FC<{
    label: string; value: string; sub?: string; accent?: string;
}> = ({ label, value, sub, accent = '#1e3a5f' }) => (
    <div style={{
        background: `linear-gradient(135deg, ${accent}08 0%, ${accent}04 100%)`,
        borderRadius: 16, padding: '20px 24px', flex: '1 1 170px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.05)', border: '1px solid #e5e7eb',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 155,
        borderTop: `3px solid ${accent}`, transition: 'transform 0.2s, box-shadow 0.2s',
        position: 'relative' as const, overflow: 'hidden', textAlign: 'center',
    }}
    onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-3px)'; (e.currentTarget as HTMLDivElement).style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)'; }}
    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)'; (e.currentTarget as HTMLDivElement).style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)'; }}
    >
        <div style={{ position: 'absolute', top: -30, right: -30, width: 80, height: 80, borderRadius: '50%', background: `${accent}08` }} />
        <div style={{ fontSize: 11, color: '#6b7280', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8 }}>{label}</div>
        <div style={{ fontSize: 30, fontWeight: 800, color: '#111827', lineHeight: 1.1, letterSpacing: -0.5 }}>{value}</div>
        {sub && <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.4, marginTop: 2 }}>{sub}</div>}
    </div>
);

/** Section wrapper with subtle card design and optional subtitle */
export const Section: React.FC<{
    title: string; subtitle?: string; children: React.ReactNode;
    style?: React.CSSProperties; full?: boolean;
    headerRight?: React.ReactNode;
    underReview?: boolean;
}> = ({ title, subtitle, children, style, full, headerRight, underReview }) => (
    <div style={{
        background: '#ffffff', borderRadius: 16, padding: '24px 28px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)',
        border: '1px solid #e8eaed', gridColumn: full ? '1 / -1' : undefined,
        transition: 'box-shadow 0.2s', ...style,
    }}>
        <div style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
                <h3 style={{
                    margin: 0, fontSize: 15, fontWeight: 700, color: '#1e293b',
                    display: 'flex', alignItems: 'center', gap: 8,
                }}>
                    <span style={{ width: 4, height: 20, borderRadius: 3, background: 'linear-gradient(180deg, #1e3a5f, #0d9488)', display: 'inline-block' }} />
                    {title}
                    {underReview && <span style={{ marginLeft: 8, color: '#94a3b8', fontStyle: 'italic', fontSize: 13, fontWeight: 400 }}>(under review)</span>}
                </h3>
                {subtitle && <p style={{ margin: '4px 0 0 12px', fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>{subtitle}</p>}
            </div>
            {headerRight && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{headerRight}</div>}
        </div>
        {children}
    </div>
);

/** Loading spinner */
export const Spinner: React.FC = () => (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 60 }}>
        <div style={{
            width: 40, height: 40, border: '3px solid #e5e7eb', borderTopColor: '#1e3a5f',
            borderRadius: '50%', animation: 'spin 0.8s linear infinite',
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
);

/** No-data placeholder */
export const NoData: React.FC = () => (
    <div style={{ color: '#94a3b8', padding: 48, textAlign: 'center', fontSize: 14, fontStyle: 'italic' }}>No data available</div>
);

// -------------------------------------------------------------------
// Shared inline styles
// -------------------------------------------------------------------

export const pillStyle: React.CSSProperties = {
    padding: '5px 14px', borderRadius: 20, border: '1px solid #d1d5db', background: '#f8fafc',
    fontSize: 12, cursor: 'pointer', marginRight: 6, color: '#64748b', fontWeight: 600,
    transition: 'all 0.15s',
};

export const pillActive: React.CSSProperties = {
    background: '#1e3a5f', color: '#fff', borderColor: '#1e3a5f',
};

export const pageBtnStyle: React.CSSProperties = {
    padding: '5px 14px', borderRadius: 8, border: '1px solid #d1d5db', background: '#ffffff',
    fontSize: 12, cursor: 'pointer', color: '#374151', fontWeight: 500, transition: 'all 0.15s',
};

/**
 * Header/Line Granularity toggle for individual cards.
 * A compact pill-style toggle that matches the dashboard design.
 */
export const GranularityToggle: React.FC<{
    value: 'header' | 'line' | 'batch';
    onChange: (v: 'header' | 'line' | 'batch') => void;
}> = ({ value, onChange }) => (
    <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
        <button
            onClick={() => onChange('batch')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                value === 'batch' ? 'bg-violet-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
        >
            Batch
        </button>
        <button
            onClick={() => onChange('header')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                value === 'header' ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
        >
            Header
        </button>
        <button
            onClick={() => onChange('line')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                value === 'line' ? 'bg-teal-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
        >
            Line
        </button>
    </div>
);

/**
 * Generic pill-style toggle for any multi-option filter.
 * Used to unify filter controls across the dashboard.
 */
export interface ToggleOption<T extends string | number> {
    value: T;
    label: string;
    activeColor?: string; // Background color when active (default: indigo)
    title?: string;
}

export interface FilterToggleProps<T extends string | number> {
    label?: string;
    labelNote?: string;
    options: ToggleOption<T>[];
    value: T;
    onChange: (v: T) => void;
}

export function FilterToggle<T extends string | number>({
    label,
    labelNote,
    options,
    value,
    onChange,
}: FilterToggleProps<T>) {
    return (
        <div>
            {label && (
                <label className="block text-xs font-medium text-gray-700 mb-1">
                    {label}
                    {labelNote && <span className="text-gray-400 italic ml-1">({labelNote})</span>}
                </label>
            )}
            <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                {options.map((opt) => {
                    const isActive = value === opt.value;
                    const bgColor = isActive 
                        ? (opt.activeColor || 'bg-white text-indigo-700')
                        : 'text-gray-600 hover:text-gray-900';
                    return (
                        <button
                            key={opt.value}
                            onClick={() => onChange(opt.value)}
                            title={opt.title}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${bgColor} ${isActive ? 'shadow-sm' : ''}`}
                        >
                            {opt.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * Visual separator between filter groups.
 * Creates logical grouping with a subtle vertical divider.
 */
export const FilterSeparator: React.FC = () => (
    <div className="self-stretch flex items-center px-2">
        <div className="h-8 w-px bg-gray-300" />
    </div>
);
