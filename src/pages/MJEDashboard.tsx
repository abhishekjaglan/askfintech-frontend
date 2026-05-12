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
import { useAuthStore } from '../stores/authStore';
import { useFeatureGate } from '../hooks/useFeatureGate';
import { PERMISSIONS } from '../shared/permissions';

import {
    KPISummaryCard,
    EntriesByRegionCard,
    DollarThresholdCard,
    ThresholdCompanyTableCard,
    // ThresholdRegionTableCard,
    TopAccountsCard,
    RegionDonutCard,
    EntryTypeTrendsCard,
    UserActivityCard,
    HFMProductCard,
    // AccountTrendsCard,
    // UserCompanyTrendCard,
    MatrixTableCard,
    TopUsersTableCard,
    ManagerBreakdownCard,
    RegionMonthComparisonCard,
    RegionDayHeatmapCard,
    // RegionTrendsCard,
} from '../components/mje';
import MJEChatPanel from '../components/mje/MJEChatPanel';
import MJEFilterDropdowns from '../components/mje/MJEFilterDropdowns';
import DataLoadStatusBanner from '../components/DataLoadStatusBanner' ;
import {
    CATMKPISummaryCard,
    CATMSegmentAnalysisCard,
    CATMPeriodTrendsCard,
    CATMTopUsersTableCard,
    CATMUserTrendsCard,
    CATMDepartmentBreakdownCard,
    CATMEntryTypeTrendsCard,
    CATMLedgerTrendsCard,
} from '../components/catm';
import type { CATMFilters, CATMFilterOptions } from '../services/catmAnalyticsApi';
import { fetchCATMFilterOptions } from '../services/catmAnalyticsApi';
import { useCATMFilterStore } from '../stores/catmFilterStore';
import CATMFilterDropdowns from '../components/catm/CATMFilterDropdowns';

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
    const datasetType = useMJEFilterStore(s => s.datasetType);
    const setDatasetType = useMJEFilterStore(s => s.setDatasetType);
    const hasCatmPermission = useAuthStore(s => (s.user?.permissions ?? []).includes('dashboard:mje'));
    const hasMjePermission = useAuthStore(s => (s.user?.permissions ?? []).includes('dashboard:mje'));
    const { isPending: mjePending, requestAccess } = useFeatureGate(PERMISSIONS.DASHBOARD.MJE);
    const catmPending = mjePending; // CATM now covered by dashboard:mje

    // Auto-select dataset based on permissions
    useEffect(() => {
        if (datasetType === 'catm' && !hasCatmPermission) {
            setDatasetType('ncr');
        }
        if (datasetType === 'ncr' && !hasMjePermission && hasCatmPermission) {
            setDatasetType('catm');
        }
    }, [datasetType, hasCatmPermission, hasMjePermission, setDatasetType]);
    const regionSource = useMJEFilterStore(s => s.regionSource);
    const setRegionSource = useMJEFilterStore(s => s.setRegionSource);
    const clearFilters = useMJEFilterStore(s => s.clearFilters);
    const [groupBy] = useState<'day' | 'week' | 'month'>('week');
    const [filtersExpanded, setFiltersExpanded] = useState(true);

    // --- CATM-specific state ---
    const [catmFilterOptions, setCatmFilterOptions] = useState<CATMFilterOptions | null>(null);
    const catmFilters = useCATMFilterStore(s => s.filters);
    const setCatmFilters = useCATMFilterStore(s => s.setFilters);
    const catmGranularity = useCATMFilterStore(s => s.granularity);
    const setCatmGranularity = useCATMFilterStore(s => s.setGranularity);
    const catmReversalMode = useCATMFilterStore(s => s.reversalMode);
    const setCatmReversalMode = useCATMFilterStore(s => s.setReversalMode);
    const clearCatmFilters = useCATMFilterStore(s => s.clearFilters);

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

        // Region source toggle
        if (regionSource !== 'company') {
            base.regionSource = regionSource;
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
    }, [filters, dataRange, last6Periods, reversalMode, regionSource]);

    // --- CATM effective filters ---
    const catmEffectiveFilters = useMemo((): CATMFilters => {
        const base: CATMFilters = { ...catmFilters };
        if (catmReversalMode !== 'include') {
            base.includeReversals = catmReversalMode;
        }
        return base;
    }, [catmFilters, catmReversalMode]);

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
            case 'hrDepartment': f.hrDepartment = [value]; break;
            case 'ledgerName':  f.ledgerName = [value]; break;
            case 'period':      f.period = [value]; break;
            case 'companyName': f.companyName = [value]; break;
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
            if (additionalFilters.companyName)                          f.companyName = [additionalFilters.companyName];
            if (additionalFilters.period && field !== 'period')         f.period = [additionalFilters.period];
            if (additionalFilters.dateFrom)                             f.dateFrom = additionalFilters.dateFrom;
            if (additionalFilters.dateTo)                               f.dateTo = additionalFilters.dateTo;
        }

        // Encode all filters as URL params
        if (f.dateFrom)             params.set('dateFrom', f.dateFrom);
        if (f.dateTo)               params.set('dateTo', f.dateTo);
        if (f.region?.length)       params.set('region', f.region.join('|'));
        if (f.entryType?.length)    params.set('entryType', f.entryType.join('|'));
        if (f.userId?.length)       params.set('userId', f.userId.join('|'));
        if (f.currency?.length)     params.set('currency', f.currency.join('|'));
        if (f.account?.length)      params.set('account', f.account.join('|'));
        if (f.hfmProduct?.length)   params.set('hfmProduct', f.hfmProduct.join('|'));
        if (f.department?.length)   params.set('department', f.department.join('|'));
        if (f.hrDepartment?.length) params.set('hrDepartment', f.hrDepartment.join('|'));
        if (f.dollarBucket)         params.set('dollarBucket', f.dollarBucket);
        if (f.dollarBucketColumn)   params.set('dollarBucketColumn', f.dollarBucketColumn);
        if (f.companyName?.length)  params.set('companyName', f.companyName.join('|'));
        if (f.period?.length)       params.set('period', f.period.join('|'));
        if (f.year?.length)         params.set('year', f.year.join('|'));
        if (f.ledgerName?.length)   params.set('ledgerName', f.ledgerName.join('|'));
        if (f.ledgerType?.length)   params.set('ledgerType', f.ledgerType.join('|'));

        navigate(`/dashboard/mje/drilldown?${params.toString()}`);
    }, [effectiveFilters, navigate]);

    // Load filter options once
    useEffect(() => {
        fetchFilterOptions().then(setFilterOptions).catch(console.error);
    }, []);

    // Load CATM filter options once
    useEffect(() => {
        fetchCATMFilterOptions().then(setCatmFilterOptions).catch(console.error);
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
    }, [setFilters]);

    // CATM multi-select helper
    const updateCatmArrayFilter = useCallback((key: keyof CATMFilters, vals: string[]) => {
        setCatmFilters(prev => {
            const next = { ...prev };
            if (vals.length) {
                Object.assign(next, { [key]: vals });
            } else {
                delete next[key];
            }
            return next;
        });
    }, [setCatmFilters]);

    // @ts-expect-error — kept for date filter (currently commented out)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const updateFilter = useCallback((key: keyof MJEFilters, val: string) => {
        setFilters(prev => {
            const next = { ...prev };
            if (val) { Object.assign(next, { [key]: val }); } else { delete next[key]; }
            return next;
        });
    }, [setFilters]);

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
    }, [filterOptions?.periods, setFilters]);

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
    }, [filterOptions?.ledgerNames, setFilters]);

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

    // CATM: period year handler
    const handleCatmPeriodYearChange = useCallback((years: string[]) => {
        setCatmFilters(prev => {
            const next = { ...prev };
            if (years.length > 0) {
                next.periodYear = years;
                const yearNums = years.map(Number);
                const matching = (catmFilterOptions?.periods ?? [])
                    .filter(p => yearNums.includes(Math.floor(p / 100)))
                    .map(String);
                if (matching.length > 0) {
                    next.period = matching;
                } else {
                    delete next.period;
                }
            } else {
                delete next.periodYear;
                delete next.period;
            }
            return next;
        });
    }, [catmFilterOptions?.periods, setCatmFilters]);

    // CATM active filter count
    const catmActiveFilterCount = Object.values(catmFilters).filter(v =>
        Array.isArray(v) ? v.length > 0 : Boolean(v),
    ).length;

    // Unified active filter count and clear handler for the filter badge
    const currentActiveFilterCount = datasetType === 'catm' ? catmActiveFilterCount : activeFilterCount;
    const currentClearFilters = datasetType === 'catm' ? clearCatmFilters : clearFilters;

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
                                <h1 className="text-lg font-bold text-white">
                                    {datasetType === 'catm' ? 'CATM' : 'NCR'} MJE Analytics Dashboard
                                    {datasetType === 'catm' && (
                                        <span className="ml-2 text-xs font-normal bg-emerald-500/30 text-emerald-200 px-2 py-0.5 rounded">
                                            Oracle ERP
                                        </span>
                                    )}
                                </h1>
                                <div className="flex items-center gap-3">
                                    <p className="text-xs text-white/60">
                                        {datasetType === 'catm' 
                                            ? 'CATM Manual Journal Entry Analysis' 
                                            : 'Manual Journal Entry Trend Analysis'}
                                    </p>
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
                    {/* Dataset Toggle (NCR vs CATM) - always visible above filters */}
                    <div className="flex items-center justify-center px-6 py-2 border-b bg-gray-50">
                        <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-gray-600">Dataset:</span>
                            <div className="inline-flex rounded-lg bg-gray-200 p-0.5">
                                {hasMjePermission ? (
                                <button
                                    onClick={() => setDatasetType('ncr')}
                                    className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${
                                        datasetType === 'ncr'
                                            ? 'bg-indigo-600 text-white shadow-sm'
                                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                                    }`}
                                >
                                    NCR Atleos
                                </button>
                                ) : (
                                <button
                                    onClick={() => requestAccess('dashboard:mje')}
                                    className="px-4 py-1.5 text-sm font-semibold rounded-md transition-all text-gray-400 hover:bg-gray-50 flex items-center gap-1.5"
                                    title={mjePending ? 'Access request pending' : 'Request NCR Atleos access'}
                                >
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                    <span className="text-xs text-amber-600">{mjePending ? 'Pending' : 'NCR Atleos'}</span>
                                </button>
                                )}
                                {hasCatmPermission ? (
                                <button
                                    onClick={() => setDatasetType('catm')}
                                    className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${
                                        datasetType === 'catm'
                                            ? 'bg-emerald-600 text-white shadow-sm'
                                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                                    }`}
                                >
                                    CATM
                                </button>
                                ) : (
                                <button
                                    onClick={() => requestAccess('dashboard:mje')}
                                    className="px-4 py-1.5 text-sm font-semibold rounded-md transition-all text-gray-400 hover:bg-gray-50 flex items-center gap-1.5"
                                    title={catmPending ? 'Access request pending' : 'Request CATM access'}
                                >
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                    <span className="text-xs text-amber-600">{catmPending ? 'Pending' : 'CATM'}</span>
                                </button>
                                )}
                            </div>
                            {datasetType === 'catm' && (
                                <span className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded">
                                    Oracle ERP Data
                                </span>
                            )}
                        </div>
                    </div>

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
                            {currentActiveFilterCount > 0 && (
                                <span className="bg-indigo-100 text-indigo-800 text-xs px-2 py-0.5 rounded-full">
                                    {currentActiveFilterCount} active
                                </span>
                            )}
                        </div>
                        {currentActiveFilterCount > 0 && (
                            <button
                                onClick={(e) => { e.stopPropagation(); currentClearFilters(); }}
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
                                {/* Filter Dropdowns (left-justified) — switch based on dataset */}
                                <div className="flex flex-wrap items-end gap-3">
                                    {datasetType === 'catm' ? (
                                        <CATMFilterDropdowns
                                            filters={catmFilters}
                                            filterOptions={catmFilterOptions}
                                            updateArrayFilter={updateCatmArrayFilter}
                                            onPeriodYearChange={handleCatmPeriodYearChange}
                                        />
                                    ) : (
                                        <MJEFilterDropdowns
                                            filters={filters}
                                            filterOptions={filterOptions}
                                            updateArrayFilter={updateArrayFilter}
                                            availablePeriods={availablePeriods}
                                            availableLedgerNames={availableLedgerNames}
                                            onYearChange={handleYearChange}
                                            onLedgerTypeChange={handleLedgerTypeChange}
                                            regionSource={regionSource}
                                        />
                                    )}
                                </div>

                                {/* Toggles (right-justified) */}
                                <div className="flex items-end gap-3 flex-shrink-0">
                                    {/* Data Range Toggle — NCR only */}
                                    {datasetType !== 'catm' && (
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
                                    )}

                                    {/* Granularity Toggle — shared (uses per-dataset store) */}
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Granularity</label>
                                        <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                                            <button
                                                onClick={() => datasetType === 'catm' ? setCatmGranularity('batch') : setGranularity('batch')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    (datasetType === 'catm' ? catmGranularity : granularity) === 'batch'
                                                        ? 'bg-violet-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Batch
                                            </button>
                                            <button
                                                onClick={() => datasetType === 'catm' ? setCatmGranularity('header') : setGranularity('header')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    (datasetType === 'catm' ? catmGranularity : granularity) === 'header'
                                                        ? 'bg-white text-indigo-700 shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Header
                                            </button>
                                            <button
                                                onClick={() => datasetType === 'catm' ? setCatmGranularity('line') : setGranularity('line')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    (datasetType === 'catm' ? catmGranularity : granularity) === 'line'
                                                        ? 'bg-teal-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Line
                                            </button>
                                        </div>
                                    </div>

                                    {/* Reversal Entries Toggle — shared (uses per-dataset store) */}
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Reversal Entries <span className="text-gray-400 italic">(under review)</span></label>
                                        <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                                            <button
                                                onClick={() => datasetType === 'catm' ? setCatmReversalMode('include') : setReversalMode('include')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    (datasetType === 'catm' ? catmReversalMode : reversalMode) === 'include'
                                                        ? 'bg-white text-indigo-700 shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Include
                                            </button>
                                            <button
                                                onClick={() => datasetType === 'catm' ? setCatmReversalMode('exclude') : setReversalMode('exclude')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    (datasetType === 'catm' ? catmReversalMode : reversalMode) === 'exclude'
                                                        ? 'bg-red-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Exclude
                                            </button>
                                            <button
                                                onClick={() => datasetType === 'catm' ? setCatmReversalMode('only') : setReversalMode('only')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    (datasetType === 'catm' ? catmReversalMode : reversalMode) === 'only'
                                                        ? 'bg-amber-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Only
                                            </button>
                                        </div>
                                    </div>

                                    {/* Region Source Toggle — NCR only */}
                                    {datasetType !== 'catm' && (
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Region Source</label>
                                        <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                                            <button
                                                onClick={() => { setRegionSource('company'); updateArrayFilter('region', []); }}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    regionSource === 'company'
                                                        ? 'bg-white text-indigo-700 shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Hierarchy
                                            </button>
                                            <button
                                                onClick={() => { setRegionSource('ledger'); updateArrayFilter('region', []); }}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    regionSource === 'ledger'
                                                        ? 'bg-blue-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Ledger
                                            </button>
                                        </div>
                                    </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ---- Main Content ---- */}
            <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
            {/* Data Load Status Banner - only show for NCR MJE since CATM doesn't have scheduled loads yet */}
            {datasetType !== 'catm' && (
                <DataLoadStatusBanner jobName="MJE_INCREMENTAL" dataSourceName="MJE Data" />
            )}

            {/* CATM Dashboard */}
            {datasetType === 'catm' ? (
                <div ref={dashboardContentRef} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 22 }}>
                    {/* CATM KPI Summary */}
                    <CATMKPISummaryCard filters={catmEffectiveFilters} granularity={catmGranularity} />

                    {/* Row: Period Trends + Segment Analysis */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
                        <CATMPeriodTrendsCard filters={catmEffectiveFilters} granularity={catmGranularity} />
                        <CATMSegmentAnalysisCard filters={catmEffectiveFilters} granularity={catmGranularity} />
                    </div>

                    {/* Row: Entry Type Trends + Ledger Trends */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
                        <CATMEntryTypeTrendsCard filters={catmEffectiveFilters} granularity={catmGranularity} />
                        <CATMLedgerTrendsCard filters={catmEffectiveFilters} granularity={catmGranularity} />
                    </div>

                    {/* User Activity Trends (full-width) */}
                    <CATMUserTrendsCard filters={catmEffectiveFilters} granularity={catmGranularity} />

                    {/* Department Breakdown (full-width) */}
                    <CATMDepartmentBreakdownCard filters={catmEffectiveFilters} granularity={catmGranularity} />

                    {/* Top Users Table (full-width) */}
                    <CATMTopUsersTableCard filters={catmEffectiveFilters} granularity={catmGranularity} />

                    {/* Bottom spacer */}
                    <div style={{ height: 40 }} />
                </div>
            ) : (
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
                <KPISummaryCard
                    filters={effectiveFilters}
                    granularity={granularity}
                    selectedPeriods={(effectiveFilters.period as string[]) ?? last6Periods}
                />

                {/* ---- Row: Entries by Region (2/3) + Region Donut (1/3) ---- */}
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 22 }}>
                    <EntriesByRegionCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />
                    <RegionDonutCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />
                </div>

                {/* ---- Region Month-over-Month Comparison ---- */}
                <RegionMonthComparisonCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- # of JE by Region by Day (heatmap) ---- */}
                <RegionDayHeatmapCard filters={effectiveFilters} groupBy={'day'} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Dollar Threshold × Region (with toggle for Net/Debit/Credit/Smart) ---- */}
                <DollarThresholdCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Dollar Threshold by Company (with Approver Counts) ---- */}
                <ThresholdCompanyTableCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Dollar Threshold by Region (with Approver Counts) ---- */}
                {/* <ThresholdRegionTableCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} /> */}


                {/* ---- Top Accounts (full-width) ---- */}
                <TopAccountsCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Entry Type Trends (full-width) ---- */}
                <EntryTypeTrendsCard filters={effectiveFilters} groupBy={groupBy} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Region Trends Over Time (full-width) ---- */}
                {/* <RegionTrendsCard filters={effectiveFilters} groupBy={groupBy} granularity={granularity} onDrilldown={handleDrilldown} /> */}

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
                {/* <UserCompanyTrendCard filters={effectiveFilters} groupBy={groupBy} granularity={granularity} onDrilldown={handleDrilldown} /> */}

                {/* ---- Cross-Attribute Matrix Table ---- */}
                <MatrixTableCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* ---- Top Users Detail Table ---- */}
                <TopUsersTableCard filters={effectiveFilters} granularity={granularity} onDrilldown={handleDrilldown} />

                {/* Bottom spacer */}
                <div style={{ height: 40 }} />
                </>
                )}
            </div>
            )}
            </div>

            {/* Floating MJE Chat Panel */}
            <MJEChatPanel />
        </div>
    );
};

export default MJEDashboard;
