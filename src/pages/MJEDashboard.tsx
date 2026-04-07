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
    fetchLastRefresh as fetchMJELastRefresh,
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
    UserCompanyTrendCard,
    MatrixTableCard,
    TopUsersTableCard,
    ManagerBreakdownCard,
} from '../components/mje';
import MJEChatPanel from '../components/mje/MJEChatPanel';
import DataLoadStatusBanner from '../components/DataLoadStatusBanner';

// ===================================================================
// Multi-select dropdown primitive
// ===================================================================

interface MultiSelectProps {
    label: string;
    options: string[];
    selected: string[];
    onChange: (v: string[]) => void;
    formatOption?: (o: string) => string;
}

const MultiSelect: React.FC<MultiSelectProps> = ({ label, options, selected, onChange, formatOption = (o) => o }) => {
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
        ? options.filter(o => formatOption(o).toLowerCase().includes(search.toLowerCase()))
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
                                <span style={{ fontWeight: selected.includes(opt) ? 600 : 400 }}>{formatOption(opt)}</span>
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
    const reversalMode = useMJEFilterStore(s => s.reversalMode);
    const setReversalMode = useMJEFilterStore(s => s.setReversalMode);
    const clearFilters = useMJEFilterStore(s => s.clearFilters);
    const [groupBy] = useState<'day' | 'week' | 'month'>('week');
    const [filtersExpanded, setFiltersExpanded] = useState(true);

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
        const base: MJEFilters = { ...filters };

        // Reversal filter
        if (reversalMode !== 'include') {
            base.includeReversals = reversalMode;
        }

        // If user manually selected periods, use those regardless of toggle
        if ((filters.period as string[])?.length > 0) {
            return base;
        }
        // If toggle is 'all', no period restriction
        if (dataRange === 'all') {
            return base;
        }
        // Otherwise (toggle is '6m'), inject last 6 periods
        if (last6Periods.length > 0) {
            return { ...base, period: last6Periods };
        }
        return base;
    }, [filters, dataRange, last6Periods, reversalMode]);

    // Dashboard content ref for PDF export
    const dashboardContentRef = useRef<HTMLDivElement>(null);
    const [exporting, setExporting] = useState(false);
    const [lastRefresh, setLastRefresh] = useState<string | null>(null);

    // Fetch last refresh time from MJE analytics
    useEffect(() => {
        const fetchLastRefresh = async () => {
            try {
                const data = await fetchMJELastRefresh();
                setLastRefresh(data?.lastRefresh || null);
            } catch { /* ignore */ }
        };
        fetchLastRefresh();
    }, []);

    // Build filter summary for PDF export
    const filterSummary = useMemo(() => {
        const parts: string[] = [];
        if (dataRange === '6m') parts.push('Last 6 months');
        if ((filters.region as string[])?.length) parts.push(`Region: ${(filters.region as string[]).join(', ')}`);
        if ((filters.entryType as string[])?.length) parts.push(`Type: ${(filters.entryType as string[]).join(', ')}`);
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
            if (additionalFilters.dollarBucketColumn)                   f.dollarBucketColumn = additionalFilters.dollarBucketColumn as MJEFilters['dollarBucketColumn'];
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
        if (f.dollarBucketColumn)   params.set('dollarBucketColumn', f.dollarBucketColumn);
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

    // @ts-expect-error — kept for date filter (currently commented out)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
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
        <div className="min-h-screen bg-gray-100">
            {/* ---- Top bar (ARCS-style sticky header) ---- */}
            <div className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-700 shadow sticky top-0 z-50">
                <div className="w-full px-4 sm:px-6 lg:px-8 py-3">
                    <div className="flex items-center justify-between relative">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => navigate('/reconciliation')}
                                className="text-white/70 hover:text-white p-2 rounded-md hover:bg-white/10 transition-colors"
                                title="Back to Reconciliation Hub"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-lg font-bold text-white">MJE Analytics Dashboard</h1>
                                <div className="flex items-center gap-3">
                                    <p className="text-xs text-white/60">Manual Journal Entry Trend Analysis</p>
                                    <div className="flex items-center gap-1 text-xs text-white/50">
                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" strokeWidth="2"/><polyline points="12 6 12 12 16 14" strokeWidth="2"/></svg>
                                        <span>
                                            Last refresh: {lastRefresh
                                                ? new Date(lastRefresh).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) + ' ET'
                                                : '...'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {/* Centered Brand */}
                        <h2
                            className="absolute left-1/2 transform -translate-x-1/2 text-xl font-medium text-white cursor-pointer hover:text-gray-200 transition-colors"
                            onClick={() => navigate('/')}
                            title="Go to Home"
                        >
                            AskFinanceTech
                        </h2>
                        <div className="flex items-center gap-3">
                            {/* Export Dashboard Button */}
                            <button
                                onClick={handleExportDashboard}
                                disabled={exporting}
                                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors disabled:opacity-70 disabled:cursor-wait"
                                title="Export entire dashboard as PDF"
                            >
                                {exporting ? (
                                    <>
                                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                                        Exporting...
                                    </>
                                ) : (
                                    <>
                                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                        </svg>
                                        Export PDF
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* ---- Collapsible Filter Panel (ARCS-style, sticky below header) ---- */}
            <div className="sticky top-[52px] z-40">
                <div className="bg-white rounded-b-lg shadow">
                    {/* Filter Header (always visible, click to expand/collapse) */}
                    <div
                        className="flex items-center justify-between px-6 py-3 cursor-pointer hover:bg-gray-50 transition-colors"
                        onClick={() => setFiltersExpanded(!filtersExpanded)}
                    >
                        <div className="flex items-center gap-2">
                            <svg
                                className={`w-4 h-4 transition-transform ${filtersExpanded ? 'rotate-90' : ''}`}
                                fill="none" stroke="currentColor" viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                            <h3 className="font-semibold text-gray-700">Filters</h3>
                            {activeFilterCount > 0 && (
                                <span className="bg-indigo-100 text-indigo-800 text-xs px-2 py-0.5 rounded-full">
                                    {activeFilterCount} active
                                </span>
                            )}
                        </div>
                        {activeFilterCount > 0 && (
                            <button
                                onClick={(e) => { e.stopPropagation(); clearFilters(); }}
                                className="text-sm text-gray-500 hover:text-gray-700"
                            >
                                Clear all
                            </button>
                        )}
                    </div>

                    {/* Filter Controls (collapsible) */}
                    {filtersExpanded && (
                        <div className="border-t px-6 py-3">
                            <div className="flex items-end justify-between gap-4">
                                {/* Filter Dropdowns (left-justified) */}
                                <div className="flex flex-wrap items-end gap-3">
                                    <MultiSelect
                                        label="Accounting Period"
                                        options={availablePeriods}
                                        selected={(filters.period as string[]) ?? []}
                                        onChange={v => updateArrayFilter('period', v)}
                                    />
                                    <MultiSelect
                                        label="Financial Year"
                                        options={(filterOptions?.years ?? []).map(String)}
                                        selected={(filters.year as string[]) ?? []}
                                        onChange={handleYearChange}
                                    />
                                    {/* Date range filters (commented out)
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">From Date</label>
                                        <input type="date" value={filters.dateFrom || ''} onChange={e => updateFilter('dateFrom', e.target.value)}
                                            className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">To Date</label>
                                        <input type="date" value={filters.dateTo || ''} onChange={e => updateFilter('dateTo', e.target.value)}
                                            className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                                    </div>
                                    */}
                                    <MultiSelect
                                        label="Region"
                                        options={filterOptions?.regions ?? []}
                                        selected={(filters.region as string[]) ?? []}
                                        onChange={v => updateArrayFilter('region', v)}
                                    />
                                    <MultiSelect
                                        label="Account Type"
                                        options={filterOptions?.entryTypes ?? []}
                                        selected={(filters.entryType as string[]) ?? []}
                                        onChange={v => updateArrayFilter('entryType', v)}
                                    />
                                    <MultiSelect
                                        label="Currency"
                                        options={filterOptions?.currencies ?? []}
                                        selected={(filters.currency as string[]) ?? []}
                                        onChange={v => updateArrayFilter('currency', v)}
                                    />
                                    <MultiSelect
                                        label="Category Type"
                                        options={filterOptions?.hfmProducts ?? []}
                                        selected={(filters.hfmProduct as string[]) ?? []}
                                        onChange={v => updateArrayFilter('hfmProduct', v)}
                                    />
                                    <MultiSelect
                                        label="Ledger Type"
                                        options={filterOptions?.ledgerTypes ?? []}
                                        selected={(filters.ledgerType as string[]) ?? []}
                                        onChange={handleLedgerTypeChange}
                                    />
                                    <MultiSelect
                                        label="Ledger Name"
                                        options={availableLedgerNames}
                                        selected={(filters.ledgerName as string[]) ?? []}
                                        onChange={v => updateArrayFilter('ledgerName', v)}
                                    />
                                    <MultiSelect
                                        label="Posted By"
                                        options={(filterOptions?.posterIds ?? []).map(p => p.id)}
                                        selected={(filters.userId as string[]) ?? []}
                                        onChange={v => updateArrayFilter('userId', v)}
                                        formatOption={id => {
                                            const match = filterOptions?.posterIds?.find(p => p.id === id);
                                            return match ? `${match.name} (${match.id})` : id;
                                        }}
                                    />
                                </div>

                                {/* Toggles (right-justified) */}
                                <div className="flex items-end gap-3 flex-shrink-0">
                                    {/* Data Range Toggle */}
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Data Range</label>
                                        <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                                            <button
                                                onClick={() => setDataRange('6m')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    dataRange === '6m'
                                                        ? 'bg-white text-indigo-700 shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                6 Months
                                            </button>
                                            <button
                                                onClick={() => setDataRange('all')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    dataRange === 'all'
                                                        ? 'bg-amber-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                All Data
                                            </button>
                                        </div>
                                    </div>

                                    {/* Granularity Toggle */}
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Granularity</label>
                                        <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                                            <button
                                                onClick={() => setGranularity('header')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    granularity === 'header'
                                                        ? 'bg-white text-indigo-700 shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Header
                                            </button>
                                            <button
                                                onClick={() => setGranularity('line')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    granularity === 'line'
                                                        ? 'bg-teal-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Line
                                            </button>
                                        </div>
                                    </div>

                                    {/* Reversal Entries Toggle */}
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Reversal Entries <span className="text-gray-400 italic">(under review)</span></label>
                                        <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                                            <button
                                                onClick={() => setReversalMode('include')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    reversalMode === 'include'
                                                        ? 'bg-white text-indigo-700 shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Include
                                            </button>
                                            <button
                                                onClick={() => setReversalMode('exclude')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    reversalMode === 'exclude'
                                                        ? 'bg-red-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Exclude
                                            </button>
                                            <button
                                                onClick={() => setReversalMode('only')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    reversalMode === 'only'
                                                        ? 'bg-amber-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Only
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ---- Main Content ---- */}
            <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
            {/* Data Load Status Banner */}
            <DataLoadStatusBanner jobName="MJE_INCREMENTAL" dataSourceName="MJE Data" />

            <div ref={dashboardContentRef} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 22 }}>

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

                {/* ---- Dollar Threshold × Region (with toggle for Net/Debit/Credit/Smart) ---- */}
                <DollarThresholdCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />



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
