/**
 * Shared constants, helpers, and UI primitives for RevPro-GL dashboard cards.
 * Mirrors the per-module shared.tsx convention used by mje/ and atr/.
 */
import React from 'react';

// -------------------------------------------------------------------
// Color palettes
// -------------------------------------------------------------------

export const PALETTE_VIVID = [
    '#059669', '#0d9488', '#2563eb', '#b45309', '#0284c7',
    '#7c3aed', '#0f766e', '#be185d', '#1d4ed8', '#a16207',
    '#0891b2', '#6d28d9', '#047857', '#dc2626', '#0369a1',
];

/** Signature accent color for the RevPro-GL dashboard (distinct from MJE's navy and ATR's cyan). */
export const REVPRO_ACCENT = '#059669';

/**
 * Colors for known STATUS values. Extensible — any status not listed here
 * falls back to cycling through PALETTE_VIVID (see getStatusColor below), since
 * the source export's full set of STATUS values is not a fixed enum.
 */
export const STATUS_COLORS: Record<string, string> = {
    NOT_IN_GL_AND_GL_INTF: '#dc2626',
    EXISTS_IN_GL: '#059669',
    Unknown: '#94a3b8',
};

/** Preferred display order for known statuses; unknown statuses are appended after. */
export const STATUS_ORDER = ['NOT_IN_GL_AND_GL_INTF', 'EXISTS_IN_GL'];

/** Resolve a color for a status value, falling back to a stable palette cycle for unknown values. */
export function getStatusColor(status: string): string {
    if (STATUS_COLORS[status]) return STATUS_COLORS[status];
    let hash = 0;
    for (let i = 0; i < status.length; i++) hash = (hash * 31 + status.charCodeAt(i)) >>> 0;
    return PALETTE_VIVID[hash % PALETTE_VIVID.length];
}

/** Sort statuses with known ones first (in STATUS_ORDER), then any unknown ones alphabetically. */
export function sortStatuses(statuses: string[]): string[] {
    const known = STATUS_ORDER.filter((s) => statuses.includes(s));
    const unknown = statuses.filter((s) => !STATUS_ORDER.includes(s)).sort();
    return [...known, ...unknown];
}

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

/** Format an ISO date/datetime string to date-only (YYYY-MM-DD). */
export const fmtDate = (p: string | null | undefined): string => {
    if (!p) return '—';
    if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
    const dateOnly = p.split('T')[0]?.split(' ')[0];
    if (dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return dateOnly;
    return p;
};

/** Format a YYYYMM integer period as "Mon YYYY", e.g. 202512 -> "Dec 2025". */
export const fmtPeriod = (period: number | string): string => {
    const s = String(period);
    if (!/^\d{6}$/.test(s)) return s;
    const year = s.substring(0, 4);
    const month = parseInt(s.substring(4, 6), 10);
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${MONTHS[month - 1] ?? s} ${year}`;
};

// -------------------------------------------------------------------
// Shared UI primitives (mirrors components/mje/shared.tsx)
// -------------------------------------------------------------------

/** KPI Card with gradient accent — centered layout */
export const KPICard: React.FC<{
    label: string; value: string; sub?: string; accent?: string;
}> = ({ label, value, sub, accent = REVPRO_ACCENT }) => (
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
}> = ({ title, subtitle, children, style, full, headerRight }) => (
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
                    <span style={{ width: 4, height: 20, borderRadius: 3, background: `linear-gradient(180deg, ${REVPRO_ACCENT}, #0d9488)`, display: 'inline-block' }} />
                    {title}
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
            width: 40, height: 40, border: '3px solid #e5e7eb', borderTopColor: REVPRO_ACCENT,
            borderRadius: '50%', animation: 'revpro-spin 0.8s linear infinite',
        }} />
        <style>{`@keyframes revpro-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
);

/** No-data placeholder */
export const NoData: React.FC = () => (
    <div style={{ color: '#94a3b8', padding: 48, textAlign: 'center', fontSize: 14, fontStyle: 'italic' }}>No data available</div>
);

// -------------------------------------------------------------------
// MultiSelect filter dropdown (mirrors components/atr/shared.tsx)
// -------------------------------------------------------------------

interface MultiSelectProps {
    label: string;
    options: string[];
    selected: string[];
    onChange: (selected: string[]) => void;
    placeholder?: string;
    className?: string;
    formatOption?: (option: string) => string;
}

export const MultiSelect: React.FC<MultiSelectProps> = ({
    label,
    options,
    selected,
    onChange,
    placeholder = 'All',
    className = '',
    formatOption = (o) => o,
}) => {
    const [isOpen, setIsOpen] = React.useState(false);
    const [search, setSearch] = React.useState('');
    const ref = React.useRef<HTMLDivElement>(null);
    const searchRef = React.useRef<HTMLInputElement>(null);

    React.useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setIsOpen(false);
                setSearch('');
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    React.useEffect(() => {
        if (isOpen && searchRef.current) searchRef.current.focus();
    }, [isOpen]);

    const handleToggle = (option: string) => {
        if (selected.includes(option)) {
            onChange(selected.filter((s) => s !== option));
        } else {
            onChange([...selected, option]);
        }
    };

    const filteredOptions = search
        ? options.filter((o) => o.toLowerCase().includes(search.toLowerCase()))
        : options;

    const displayText = selected.length === 0 ? placeholder : `${selected.length} selected`;

    return (
        <div ref={ref} className={`relative ${className}`}>
            <label className="block text-[11px] text-gray-500 mb-0.5">{label}</label>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full px-2.5 py-1.5 text-left text-xs bg-white border rounded-md hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 flex items-center justify-between ${
                    selected.length > 0 ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200'
                }`}
            >
                <span className="truncate">{displayText}</span>
                <span className="text-gray-400 text-[10px]">▼</span>
            </button>
            {isOpen && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg">
                    <div className="p-1.5 border-b border-gray-100">
                        <input
                            ref={searchRef}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search..."
                            className="w-full px-2 py-1 text-xs border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            onKeyDown={(e) => e.stopPropagation()}
                        />
                    </div>
                    <div className="flex gap-2 px-2.5 py-1 border-b border-gray-100 text-[11px]">
                        <button onClick={() => onChange([...options])} className="text-blue-600 hover:underline font-medium">
                            All
                        </button>
                        {search && filteredOptions.length > 0 && (
                            <button
                                onClick={() => {
                                    const extra = filteredOptions.filter((o) => !selected.includes(o));
                                    if (extra.length > 0) onChange([...selected, ...extra]);
                                }}
                                className="text-cyan-600 hover:underline font-medium"
                            >
                                +Visible
                            </button>
                        )}
                        <button onClick={() => onChange([])} className="text-red-500 hover:underline font-medium">
                            Clear
                        </button>
                    </div>
                    <div className="max-h-52 overflow-auto">
                        {filteredOptions.map((option) => (
                            <label
                                key={option}
                                className={`flex items-center px-2.5 py-1.5 cursor-pointer text-xs ${
                                    selected.includes(option) ? 'bg-emerald-50' : 'hover:bg-gray-50'
                                }`}
                            >
                                <input
                                    type="checkbox"
                                    checked={selected.includes(option)}
                                    onChange={() => handleToggle(option)}
                                    className="mr-2 accent-emerald-600"
                                />
                                <span className={selected.includes(option) ? 'font-medium' : ''}>{formatOption(option)}</span>
                            </label>
                        ))}
                        {filteredOptions.length === 0 && (
                            <div className="px-3 py-3 text-gray-400 text-xs text-center italic">
                                {search ? `No results for "${search}"` : 'No options'}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
