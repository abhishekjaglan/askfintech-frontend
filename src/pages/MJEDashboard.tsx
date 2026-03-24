/**
 * MJE Analytics Dashboard — Orchestrator
 *
 * Slim layout component that manages shared state (filters, groupBy,
 * granularity) and renders modular card components. Each card fetches
 * its own data via useState/useEffect.
 *
 * Changes vs. previous monolith:
 *  • Multi-select filters (checkbox dropdowns) instead of single <select>
 *  • Period & Year filter dropdowns
 *  • Line Level / Header Level granularity toggle
 *  • "By Volume" button renamed to "Dollar Value" (in TopAccountsCard)
 *  • Date-only x-axis (fmtDate strips time — handled in card components)
 *  • All chart/table logic moved to src/components/mje/*
 */

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    fetchFilterOptions,
    type MJEFilters,
    type FilterOptions
} from '../services/mjeAnalyticsApi';
import { exportDashboardToPDF } from '../utils/exportUtils';
import { useMJEFilterStore } from '../stores/mjeFilterStore';

import {
    KPISummaryCard,
    EntriesByRegionCard,
    DollarThresholdCard,
    TopAccountsCard,
    RegionDonutCard,
    EntryTypeTrendsCard,
    UserActivityCard,
    HFMProductCard,
    // AccountTrendsCard,
    DepartmentCard,
    UserCompanyTrendCard,
    MatrixTableCard,
    TopUsersTableCard,
    ManagerBreakdownCard,
} from '../components/mje';
import MJEChatPanel from '../components/mje/MJEChatPanel';

// ===================================================================
// Multi-select dropdown primitive
// ===================================================================

interface MultiSelectProps {
    label: string;
    options: string[];
    selected: string[];
    onChange: (v: string[]) => void;
}

const MultiSelect: React.FC<MultiSelectProps> = ({ label, options, selected, onChange }) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const ref = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    // close on outside click, reset search
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
                setSearch('');
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Auto-focus search input when dropdown opens
    useEffect(() => {
        if (open && searchRef.current) searchRef.current.focus();
    }, [open]);

    const toggle = (val: string) => {
        onChange(
            selected.includes(val)
                ? selected.filter(v => v !== val)
                : [...selected, val],
        );
    };

    const filtered = search
        ? options.filter(o => o.toLowerCase().includes(search.toLowerCase()))
        : options;

    return (
        <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
            <button
                onClick={() => setOpen(o => !o)}
                style={{
                    ...inputStyle,
                    display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
                    background: selected.length ? '#eef2ff' : '#ffffff',
                    borderColor: selected.length ? '#6366f1' : '#d1d5db',
                }}
            >
                {label}
                {selected.length > 0 && (
                    <span style={{
                        background: '#6366f1', color: '#fff', borderRadius: 10,
                        padding: '0 7px', fontSize: 10, fontWeight: 700, lineHeight: '18px',
                    }}>{selected.length}</span>
                )}
                <span style={{ marginLeft: 4, fontSize: 10, color: '#94a3b8' }}>▾</span>
            </button>

            {open && (
                <div style={{
                    position: 'absolute', top: '100%', left: 0, zIndex: 100,
                    background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.12)', minWidth: 220, marginTop: 4,
                    display: 'flex', flexDirection: 'column',
                }}>
                    {/* Search */}
                    <div style={{ padding: '8px 10px 6px', borderBottom: '1px solid #f1f5f9', flexShrink: 0 }}>
                        <input
                            ref={searchRef}
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search…"
                            style={{
                                width: '100%', boxSizing: 'border-box',
                                padding: '5px 10px', borderRadius: 6, border: '1px solid #e2e8f0',
                                fontSize: 12, color: '#374151', outline: 'none', background: '#f8fafc',
                            }}
                            onKeyDown={e => e.stopPropagation()}
                        />
                    </div>
                    {/* All / +Visible / Clear */}
                    <div style={{ display: 'flex', gap: 8, padding: '4px 14px 6px', borderBottom: '1px solid #f1f5f9', flexShrink: 0 }}>
                        <button onClick={() => onChange([...options])}
                            style={{ fontSize: 11, color: '#2563eb', cursor: 'pointer', background: 'none', border: 'none', fontWeight: 600 }}>
                            All
                        </button>
                        {search && filtered.length > 0 && (
                            <button onClick={() => {
                                const extra = filtered.filter(o => !selected.includes(o));
                                if (extra.length > 0) onChange([...selected, ...extra]);
                            }}
                                style={{ fontSize: 11, color: '#0284c7', cursor: 'pointer', background: 'none', border: 'none', fontWeight: 600 }}>
                                +Visible
                            </button>
                        )}
                        <button onClick={() => onChange([])}
                            style={{ fontSize: 11, color: '#ef4444', cursor: 'pointer', background: 'none', border: 'none', fontWeight: 600 }}>
                            Clear
                        </button>
                    </div>
                    {/* Options list */}
                    <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                        {filtered.map(opt => (
                            <label key={opt} style={{
                                display: 'flex', alignItems: 'center', gap: 8, padding: '5px 14px',
                                cursor: 'pointer', fontSize: 12, color: '#334155',
                                background: selected.includes(opt) ? '#f0f4ff' : 'transparent',
                                transition: 'background 0.1s',
                            }}
                            onMouseEnter={e => { if (!selected.includes(opt)) (e.currentTarget as HTMLLabelElement).style.background = '#f8fafc'; }}
                            onMouseLeave={e => { if (!selected.includes(opt)) (e.currentTarget as HTMLLabelElement).style.background = 'transparent'; }}
                            >
                                <input
                                    type="checkbox"
                                    checked={selected.includes(opt)}
                                    onChange={() => toggle(opt)}
                                    style={{ accentColor: '#6366f1' }}
                                />
                                <span style={{ fontWeight: selected.includes(opt) ? 600 : 400 }}>{opt}</span>
                            </label>
                        ))}
                        {filtered.length === 0 && (
                            <div style={{ padding: '12px 14px', color: '#94a3b8', fontSize: 12, fontStyle: 'italic' }}>
                                {search ? `No results for "${search}"` : 'No options'}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

// ===================================================================
// Main Dashboard
// ===================================================================

const MJEDashboard: React.FC = () => {
    const navigate = useNavigate();

    // --- Shared state (persisted in Zustand store across navigation) ---
    const [filterOptions, setFilterOptions] = useState<FilterOptions | null>(null);
    const filters = useMJEFilterStore(s => s.filters);
    const setFilters = useMJEFilterStore(s => s.setFilters);
    const granularity = useMJEFilterStore(s => s.granularity);
    const setGranularity = useMJEFilterStore(s => s.setGranularity);
    const dataRange = useMJEFilterStore(s => s.dataRange);
    const setDataRange = useMJEFilterStore(s => s.setDataRange);
    const clearFilters = useMJEFilterStore(s => s.clearFilters);
    const [groupBy] = useState<'day' | 'week' | 'month'>('week');

    // Compute the last 6 accounting periods from available periods
    const last6Periods = useMemo(() => {
        const periods = filterOptions?.periods ?? [];
        if (periods.length === 0) return [];
        // periods are integers like 202601, 202602 — sort descending and take last 6
        const sorted = [...periods].sort((a, b) => b - a);
        return sorted.slice(0, 6).map(String);
    }, [filterOptions?.periods]);

    // Effective filters: apply 6-month restriction if toggle is on and user hasn't manually selected periods
    const effectiveFilters = useMemo(() => {
        // If user manually selected periods, use those regardless of toggle
        if ((filters.period as string[])?.length > 0) {
            return filters;
        }
        // If toggle is 'all', no period restriction
        if (dataRange === 'all') {
            return filters;
        }
        // Otherwise (toggle is '6m'), inject last 6 periods
        if (last6Periods.length > 0) {
            return { ...filters, period: last6Periods };
        }
        return filters;
    }, [filters, dataRange, last6Periods]);

    // Dashboard content ref for PDF export
    const dashboardContentRef = useRef<HTMLDivElement>(null);
    const [exporting, setExporting] = useState(false);

    // Build filter summary for PDF export
    const filterSummary = useMemo(() => {
        const parts: string[] = [];
        if (dataRange === '6m') parts.push('Last 6 months');
        if ((filters.region as string[])?.length) parts.push(`Region: ${(filters.region as string[]).join(', ')}`);
        if ((filters.entryType as string[])?.length) parts.push(`Type: ${(filters.entryType as string[]).join(', ')}`);
        if ((filters.department as string[])?.length) parts.push(`Dept: ${(filters.department as string[]).join(', ')}`);
        if (parts.length === 0) return dataRange === 'all' ? 'All data' : 'Last 6 months';
        return parts.join(' | ');
    }, [filters, dataRange]);

    const handleExportDashboard = async () => {
        if (!dashboardContentRef.current || exporting) return;
        setExporting(true);
        try {
            await exportDashboardToPDF(dashboardContentRef.current, `mje-dashboard-${new Date().toISOString().slice(0, 10)}`, {
                title: 'MJE Analytics Dashboard',
                filterSummary,
                format: 'a3',
            });
        } catch (err) {
            console.error('Dashboard export failed:', err);
        } finally {
            setExporting(false);
        }
    };

    // Handle drill-down navigation: encodes drilldown dimension as standard filter (overriding
    // the existing dashboard filter for that field), so the drilldown page always shows correct data.
    // drilldownField/Value are kept in URL params only for the page title display.
    const handleDrilldown = useCallback((field: string, value: string, additionalFilters?: Record<string, string>) => {
        const params = new URLSearchParams();

        // Keep for page title display only (not used for data filtering in backend)
        params.set('drilldownField', field);
        params.set('drilldownValue', value);

        // Start from a mutable copy of existing effective filters
        const f: MJEFilters = { ...effectiveFilters };

        // Override the matching filter dimension with the clicked value (drilldown overrides dashboard filter)
        switch (field) {
            case 'region':      f.region = [value]; break;
            case 'entryType':   f.entryType = [value]; break;
            case 'userId':
            case 'posterId':    f.userId = [value]; break;
            case 'currency':    f.currency = [value]; break;
            case 'account':     f.account = [value]; break;
            case 'hfmProduct':  f.hfmProduct = [value]; break;
            case 'department':  f.department = [value]; break;
            case 'ledgerName':  f.ledgerName = [value]; break;
            case 'period':      f.period = [value]; break;
            // 'manager' has no standard filter — handled via drilldownField/Value in backend
        }

        // Merge additional compound filters from charts (e.g. entryType from stacked bar click)
        if (additionalFilters) {
            if (additionalFilters.region && field !== 'region')         f.region = [additionalFilters.region];
            if (additionalFilters.entryType && field !== 'entryType')   f.entryType = [additionalFilters.entryType];
            if (additionalFilters.posterId)                             f.userId = [additionalFilters.posterId];
            if (additionalFilters.account && field !== 'account')       f.account = [additionalFilters.account];
            if (additionalFilters.dollarBucket)                         f.dollarBucket = additionalFilters.dollarBucket;
        }

        // Encode all filters as URL params
        if (f.dateFrom)             params.set('dateFrom', f.dateFrom);
        if (f.dateTo)               params.set('dateTo', f.dateTo);
        if (f.region?.length)       params.set('region', f.region.join(','));
        if (f.entryType?.length)    params.set('entryType', f.entryType.join(','));
        if (f.userId?.length)       params.set('userId', f.userId.join(','));
        if (f.currency?.length)     params.set('currency', f.currency.join(','));
        if (f.account?.length)      params.set('account', f.account.join(','));
        if (f.hfmProduct?.length)   params.set('hfmProduct', f.hfmProduct.join(','));
        if (f.department?.length)   params.set('department', f.department.join(','));
        if (f.dollarBucket)         params.set('dollarBucket', f.dollarBucket);
        if (f.period?.length)       params.set('period', f.period.join(','));
        if (f.year?.length)         params.set('year', f.year.join(','));
        if (f.ledgerName?.length)   params.set('ledgerName', f.ledgerName.join(','));
        if (f.ledgerType?.length)   params.set('ledgerType', f.ledgerType.join(','));

        navigate(`/dashboard/mje/drilldown?${params.toString()}`);
    }, [effectiveFilters, navigate]);

    // Load filter options once
    useEffect(() => {
        fetchFilterOptions().then(setFilterOptions).catch(console.error);
    }, []);

    // --- Multi-select helpers ---
    const updateArrayFilter = useCallback((key: keyof MJEFilters, vals: string[]) => {
        setFilters(prev => {
            const next = { ...prev };
            if (vals.length) {
                Object.assign(next, { [key]: vals });
            } else {
                delete next[key];
            }
            return next;
        });
    }, []);

    const updateFilter = useCallback((key: keyof MJEFilters, val: string) => {
        setFilters(prev => {
            const next = { ...prev };
            if (val) { Object.assign(next, { [key]: val }); } else { delete next[key]; }
            return next;
        });
    }, []);

    // When year changes, auto-fill ONLY the periods (YYYYMM) that belong to
    // the selected year(s).  e.g. year 2026 → keep only 202601, 202602, …
    // When years are cleared, periods are cleared too.
    const handleYearChange = useCallback((years: string[]) => {
        setFilters(prev => {
            const next = { ...prev };
            if (years.length > 0) {
                next.year = years;
                const yearNums = years.map(Number);
                const matching = (filterOptions?.periods ?? [])
                    .filter(p => yearNums.includes(Math.floor(p / 100)))
                    .map(String);
                if (matching.length > 0) {
                    next.period = matching;
                } else {
                    // No periods found for selected year(s) — don't restrict
                    delete next.period;
                }
            } else {
                delete next.year;
                delete next.period;
            }
            return next;
        });
    }, [filterOptions?.periods]);

    // When year(s) are selected, narrow the Period dropdown to only those years
    const availablePeriods = useMemo(() => {
        const allPeriods = (filterOptions?.periods ?? []).map(String);
        const selectedYears = (filters.year as string[]) ?? [];
        const filtered = selectedYears.length === 0
            ? allPeriods
            : allPeriods.filter(p => selectedYears.map(Number).includes(Math.floor(Number(p) / 100)));
        // Sort descending so most recent periods appear first
        return filtered.sort((a, b) => Number(b) - Number(a));
    }, [filterOptions?.periods, filters.year]);

    // ---------------------------------------------------------------
    // Ledger Type → Ledger Name dependency
    // Mirrors the GENERATED ALWAYS AS STORED column logic in PostgreSQL:
    //   ATM Management Ledger | ATM Consol Hybrid | %-PL-% → Primary | %-SL-% → Secondary
    // ---------------------------------------------------------------
    const getLedgerType = (name: string): string => {
        if (name === 'ATM Management Ledger') return 'ATM Management Ledger';
        if (name === 'ATM Consol Hybrid') return 'ATM Consol Hybrid';
        if (name.includes('-PL-')) return 'Primary Ledger';
        if (name.includes('-SL-')) return 'Secondary Ledger';
        return 'Unknown';
    };

    // When ledger type(s) change, auto-select all ledger names belonging to those types.
    // Mirrors the period auto-fill behaviour driven by financial year selection.
    const handleLedgerTypeChange = useCallback((types: string[]) => {
        setFilters(prev => {
            const next = { ...prev };
            if (types.length > 0) {
                next.ledgerType = types;
                const matching = (filterOptions?.ledgerNames ?? [])
                    .filter(n => types.includes(getLedgerType(n)));
                if (matching.length > 0) {
                    next.ledgerName = matching;
                } else {
                    delete next.ledgerName;
                }
            } else {
                delete next.ledgerType;
                delete next.ledgerName;
            }
            return next;
        });
    }, [filterOptions?.ledgerNames]);

    // Narrow the Ledger Name dropdown to only names belonging to the selected type(s).
    const availableLedgerNames = useMemo(() => {
        const allNames = filterOptions?.ledgerNames ?? [];
        const selectedTypes = (filters.ledgerType as string[]) ?? [];
        if (selectedTypes.length === 0) return allNames;
        return allNames.filter(n => selectedTypes.includes(getLedgerType(n)));
    }, [filterOptions?.ledgerNames, filters.ledgerType]);

    // Active filter badge count
    const activeFilterCount = Object.values(filters).filter(v =>
        Array.isArray(v) ? v.length > 0 : Boolean(v),
    ).length;

    // ===============================================================
    // Render
    // ===============================================================

    return (
        <div style={{ height: '100vh', overflowY: 'auto', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)' }}>
            {/* ---- Top bar ---- */}
            <div style={{
                background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)',
                padding: '14px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                position: 'sticky', top: 0, zIndex: 50, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                /* For centered brand positioning */
            }} className="relative">
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <button onClick={() => navigate('/reconciliation')} style={{
                        background: 'rgba(255,255,255,0.15)', border: 'none', cursor: 'pointer', fontSize: 18,
                        padding: '6px 10px', borderRadius: 8, color: '#fff', transition: 'background 0.15s',
                    }} title="Back to Reconciliation Hub"
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'; }}
                    >←</button>
                    <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#ffffff', letterSpacing: -0.3 }}>
                        MJE Analytics Dashboard
                    </h1>
                </div>
                {/* Centered Brand */}
                <h2 
                    style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: 20, fontWeight: 500, color: '#fff', cursor: 'pointer', margin: 0, transition: 'color 0.2s' }}
                    onClick={() => navigate('/')}
                    onMouseEnter={e => { (e.currentTarget as HTMLHeadingElement).style.color = 'rgba(255,255,255,0.8)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLHeadingElement).style.color = '#fff'; }}
                    title="Go to Home"
                >
                    AskFinanceTech
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    {/* Modern granularity toggle */}
                    {/* Data Range Toggle (6 Months / All) */}
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        background: 'rgba(255,255,255,0.1)', borderRadius: 24, padding: '4px 6px',
                    }}>
                        <span style={{
                            fontSize: 12, fontWeight: 600, color: dataRange === '6m' ? '#fff' : 'rgba(255,255,255,0.5)',
                            transition: 'color 0.2s',
                        }}>6 Months</span>
                        <button
                            onClick={() => setDataRange(dataRange === '6m' ? 'all' : '6m')}
                            aria-label={`Switch to ${dataRange === '6m' ? 'all' : '6 months'} data`}
                            style={{
                                position: 'relative', width: 44, height: 24, borderRadius: 12,
                                border: 'none', cursor: 'pointer', padding: 0,
                                background: dataRange === 'all'
                                    ? 'linear-gradient(135deg, #f59e0b, #ef4444)'
                                    : 'rgba(255,255,255,0.3)',
                                transition: 'background 0.3s ease',
                                boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.2)',
                            }}
                        >
                            <div style={{
                                position: 'absolute', top: 2,
                                left: dataRange === 'all' ? 22 : 2,
                                width: 20, height: 20, borderRadius: '50%',
                                background: '#fff',
                                boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
                                transition: 'left 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            }} />
                        </button>
                        <span style={{
                            fontSize: 12, fontWeight: 600, color: dataRange === 'all' ? '#fff' : 'rgba(255,255,255,0.5)',
                            transition: 'color 0.2s',
                        }}>All</span>
                    </div>

                    {/* Granularity Toggle (Header / Line) */}
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        background: 'rgba(255,255,255,0.1)', borderRadius: 24, padding: '4px 6px',
                    }}>
                        <span style={{
                            fontSize: 12, fontWeight: 600, color: granularity === 'header' ? '#fff' : 'rgba(255,255,255,0.5)',
                            transition: 'color 0.2s',
                        }}>Header</span>
                        <button
                            onClick={() => setGranularity(granularity === 'header' ? 'line' : 'header')}
                            aria-label={`Switch to ${granularity === 'header' ? 'line' : 'header'} level`}
                            style={{
                                position: 'relative', width: 44, height: 24, borderRadius: 12,
                                border: 'none', cursor: 'pointer', padding: 0,
                                background: granularity === 'line'
                                    ? 'linear-gradient(135deg, #22d3ee, #6366f1)'
                                    : 'rgba(255,255,255,0.3)',
                                transition: 'background 0.3s ease',
                                boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.2)',
                            }}
                        >
                            <div style={{
                                position: 'absolute', top: 2,
                                left: granularity === 'line' ? 22 : 2,
                                width: 20, height: 20, borderRadius: '50%',
                                background: '#fff',
                                boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
                                transition: 'left 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            }} />
                        </button>
                        <span style={{
                            fontSize: 12, fontWeight: 600, color: granularity === 'line' ? '#fff' : 'rgba(255,255,255,0.5)',
                            transition: 'color 0.2s',
                        }}>Line</span>
                    </div>

                    {/* Export Dashboard Button */}
                    <button
                        onClick={handleExportDashboard}
                        disabled={exporting}
                        style={{
                            background: 'rgba(255,255,255,0.15)', border: 'none', cursor: exporting ? 'wait' : 'pointer',
                            fontSize: 12, fontWeight: 600, padding: '8px 14px', borderRadius: 8, color: '#fff',
                            transition: 'background 0.15s', display: 'flex', alignItems: 'center', gap: 6,
                            opacity: exporting ? 0.7 : 1,
                        }}
                        title="Export entire dashboard as PDF"
                        onMouseEnter={e => { if (!exporting) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'; }}
                    >
                        {exporting ? (
                            <>
                                <span style={{ width: 14, height: 14, border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                                Exporting...
                            </>
                        ) : (
                            <>📄 Export Dashboard</>
                        )}
                    </button>

                    <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>
                        Manual Journal Entry Trend Analysis
                    </div>
                </div>
            </div>

            {/* ---- Sticky Filters bar ---- */}
            <div style={{
                position: 'sticky', top: 52, zIndex: 45,
                background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(12px)',
                padding: '12px 28px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                borderBottom: '1px solid #e5e7eb',
                display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center',
            }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1', display: 'inline-block' }} /> Filters
                        {activeFilterCount > 0 && (
                            <span style={{
                                background: '#6366f1', color: '#fff', borderRadius: 10,
                                padding: '1px 8px', fontSize: 10, fontWeight: 700, marginLeft: 2,
                            }}>{activeFilterCount} active</span>
                        )}
                    </span>

                    {/* Multi-select: Period */}
                    <MultiSelect
                        label="Accounting Period"
                        options={availablePeriods}
                        selected={(filters.period as string[]) ?? []}
                        onChange={v => updateArrayFilter('period', v)}
                    />

                    {/* Multi-select: Year */}
                    <MultiSelect
                        label="Financial Year"
                        options={(filterOptions?.years ?? []).map(String)}
                        selected={(filters.year as string[]) ?? []}
                        onChange={handleYearChange}
                    />

                    {/* Date range */}
                    <input type="date" value={filters.dateFrom || ''} onChange={e => updateFilter('dateFrom', e.target.value)}
                        style={inputStyle} title="From date" />
                    <span style={{ color: '#94a3b8', fontSize: 13 }}>–</span>
                    <input type="date" value={filters.dateTo || ''} onChange={e => updateFilter('dateTo', e.target.value)}
                        style={inputStyle} title="To date" />

                    {/* Multi-select: Region */}
                    <MultiSelect
                        label="Region"
                        options={filterOptions?.regions ?? []}
                        selected={(filters.region as string[]) ?? []}
                        onChange={v => updateArrayFilter('region', v)}
                    />

                    {/* Multi-select: Account Type */}
                    <MultiSelect
                        label="Account Type"
                        options={filterOptions?.entryTypes ?? []}
                        selected={(filters.entryType as string[]) ?? []}
                        onChange={v => updateArrayFilter('entryType', v)}
                    />

                    {/* Multi-select: Currency */}
                    <MultiSelect
                        label="Currency"
                        options={filterOptions?.currencies ?? []}
                        selected={(filters.currency as string[]) ?? []}
                        onChange={v => updateArrayFilter('currency', v)}
                    />

                    {/* Multi-select: Category Type (formerly HFM Product) */}
                    <MultiSelect
                        label="Category Type"
                        options={filterOptions?.hfmProducts ?? []}
                        selected={(filters.hfmProduct as string[]) ?? []}
                        onChange={v => updateArrayFilter('hfmProduct', v)}
                    />

                    {/* Multi-select: Ledger Type — auto-selects matching Ledger Names */}
                    <MultiSelect
                        label="Ledger Type"
                        options={filterOptions?.ledgerTypes ?? []}
                        selected={(filters.ledgerType as string[]) ?? []}
                        onChange={handleLedgerTypeChange}
                    />

                    {/* Multi-select: Ledger Name — filtered by selected Ledger Type(s) */}
                    <MultiSelect
                        label="Ledger Name"
                        options={availableLedgerNames}
                        selected={(filters.ledgerName as string[]) ?? []}
                        onChange={v => updateArrayFilter('ledgerName', v)}
                    />

                    {/* Multi-select: Department */}
                    <MultiSelect
                        label="Department"
                        options={filterOptions?.departments ?? []}
                        selected={(filters.department as string[]) ?? []}
                        onChange={v => updateArrayFilter('department', v)}
                    />

                    {/* Clear filters */}
                    <button onClick={() => clearFilters()} style={{
                        padding: '7px 16px', borderRadius: 8, border: '1px solid #d1d5db', background: '#f8fafc',
                        cursor: 'pointer', fontSize: 12, color: '#64748b', fontWeight: 600, transition: 'all 0.15s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#e2e8f0'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = '#f8fafc'; }}
                    >✕ Clear</button>
            </div>

            <div ref={dashboardContentRef} style={{ width: '100%', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 22 }}>

                {/* Wait for filter options when 6m is selected, to avoid fetching all data first */}
                {dataRange === '6m' && !filterOptions ? (
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 80 }}>
                        <div style={{
                            width: 48, height: 48, border: '4px solid #e5e7eb', borderTopColor: '#4338ca',
                            borderRadius: '50%', animation: 'spin 0.8s linear infinite',
                        }} />
                        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                    </div>
                ) : (
                <>

                {/* ---- KPI Summary ---- */}
                <KPISummaryCard filters={effectiveFilters} granularity={granularity} />

                {/* ---- Row: Entries by Region (2/3) + Region Donut (1/3) ---- */}
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 22 }}>
                    <EntriesByRegionCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />
                    <RegionDonutCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />
                </div>

                {/* ---- Dollar Threshold × Region ---- */}
                <DollarThresholdCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Department Breakdown (full-width) ---- */}
                <DepartmentCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Top Accounts (full-width) ---- */}
                <TopAccountsCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Entry Type Trends (full-width) ---- */}
                <EntryTypeTrendsCard filters={effectiveFilters} groupBy={groupBy} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- User Activity + Manager Breakdown (side-by-side) ---- */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                    <UserActivityCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />
                    <ManagerBreakdownCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />
                </div>

                {/* ---- Category Type (full-width) ---- */}
                <HFMProductCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Account Trends (full-width) ---- */}
                {/* <AccountTrendsCard filters={effectiveFilters} groupBy={groupBy} granularity={granularity} /> */}

                {/* ---- User × Company Trend (full-width) ---- */}
                <UserCompanyTrendCard filters={effectiveFilters} groupBy={groupBy} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Cross-Attribute Matrix Table ---- */}
                <MatrixTableCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Top Users Detail Table ---- */}
                <TopUsersTableCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* Bottom spacer */}
                <div style={{ height: 40 }} />
                </>
                )}
            </div>

            {/* Floating MJE Chat Panel */}
            <MJEChatPanel />
        </div>
    );
};

// ===================================================================
// Inline styles
// ===================================================================

const inputStyle: React.CSSProperties = {
    padding: '7px 12px', borderRadius: 8, border: '1px solid #d1d5db',
    background: '#ffffff', fontSize: 12, color: '#374151', outline: 'none', minWidth: 110,
    transition: 'border-color 0.15s, box-shadow 0.15s',
};

export default MJEDashboard;
