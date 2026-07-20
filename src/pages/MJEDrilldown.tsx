/**
 * MJE Drilldown Page
 * 
 * Displays raw MJE data rows with true page-based (offset) pagination. Users
 * arrive here by clicking on chart elements (regions, accounts, etc.) from
 * the dashboard.
 * 
 * Features:
 * - Page-based pagination: "Page X of Y", First/Prev/Next/Last navigation,
 *   and a rows-per-page selector (50 / 100 / 1,000 / 2,000 / 5,000 / 10,000)
 * - Dropdown filters for key fields (matching main dashboard)
 * - Client-side column filters on loaded data
 * - Sortable columns
 * - Export to CSV (choice of "Export Current Page" or "Export All Matching
 *   Rows" — the latter is fetched directly from the server and capped at
 *   MAX_EXPORT_ALL_ROWS for safety) or PDF (current view only)
 * - Back button to return to dashboard
 * - Scrollable layout
 */

import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    FiAlertTriangle, FiChevronDown, FiDownload, FiGrid, FiFileText,
    FiChevronsLeft, FiChevronLeft, FiChevronRight, FiChevronsRight,
} from 'react-icons/fi';
import {
    useReactTable, getCoreRowModel, getSortedRowModel,
    getFilteredRowModel, flexRender, createColumnHelper,
    type SortingState, type ColumnFiltersState,
    type HeaderGroup, type Header, type Row,
} from '@tanstack/react-table';
import {
    fetchDrilldownData,
    fetchFilterOptions,
    type Granularity,
    type MJEFilters,
    type DrilldownRow,
    type FilterOptions,
} from '../services/mjeAnalyticsApi';
import { exportToCSV, exportToPDF } from '../utils/exportUtils';
import { useMJEFilterStore } from '../stores/mjeFilterStore';
import MJEFilterDropdowns from '../components/mje/MJEFilterDropdowns';

// -------------------------------------------------------------------
// Styling constants
// -------------------------------------------------------------------

// Page-size options for the drilldown table, per user request.
const PAGE_SIZE_OPTIONS = [50, 100, 1000, 2000, 5000, 10000];

// Hard ceiling for "Export All Matching Rows" — mirrors the backend's
// MAX_DRILLDOWN_LOAD_ALL safety cap. If the true total exceeds this, the
// exported CSV is truncated and the UI surfaces a warning rather than
// silently producing a partial export that looks complete.
const MAX_EXPORT_ALL_ROWS = 50000;

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

const fmtUSD = (n: number | string) => {
    const v = Number(n);
    if (v == null || isNaN(v)) return '$0.00';
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(v);
};

// Format integer without commas (for IDs and Period)
const fmtInt = (n: number | string) => {
    if (n == null) return '—';
    const num = typeof n === 'string' ? parseInt(n, 10) : n;
    if (isNaN(num)) return '—';
    return String(Math.floor(num));
};

const fmtNum = (n: number | string) => {
    const v = Number(n);
    return (v == null || isNaN(v)) ? '0' : v.toLocaleString();
};

// Stable column helper — defined at module level to avoid useMemo dependency warnings
const columnHelper = createColumnHelper<DrilldownRow>();

/**
 * Parse filters from URL search params.
 * Multi-select values are stored as pipe-separated strings.
 */
function parseFiltersFromParams(params: URLSearchParams): MJEFilters {
    const filters: MJEFilters = {};
    const get = (k: string) => params.get(k)?.split('|').filter(Boolean);
    
    filters.dateFrom = params.get('dateFrom') || undefined;
    filters.dateTo = params.get('dateTo') || undefined;
    filters.region = get('region');
    filters.entryType = get('entryType');
    filters.userId = get('userId');
    filters.currency = get('currency');
    filters.account = get('account');
    filters.hfmProduct = get('hfmProduct');
    filters.period = get('period');
    filters.year = get('year');
    filters.ledgerName = get('ledgerName');
    filters.ledgerType = get('ledgerType');
    filters.department = get('department');
    filters.hrDepartment = get('hrDepartment');
    filters.companyName = get('companyName');
    filters.dollarBucket = params.get('dollarBucket') || undefined;
    const dollarBucketColumn = params.get('dollarBucketColumn');
    if (dollarBucketColumn === 'net' || dollarBucketColumn === 'debit' || dollarBucketColumn === 'credit' || dollarBucketColumn === 'smart') {
        filters.dollarBucketColumn = dollarBucketColumn;
    }

    const includeReversals = params.get('includeReversals');
    if (includeReversals === 'include' || includeReversals === 'exclude' || includeReversals === 'only') {
        filters.includeReversals = includeReversals;
    }

    const regionSource = params.get('regionSource');
    if (regionSource === 'company' || regionSource === 'ledger') {
        filters.regionSource = regionSource;
    }
    
    return filters;
}

// -------------------------------------------------------------------
// Component
// -------------------------------------------------------------------

const MJEDrilldown: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    
    // Parse params from URL
    const initialFilters = useMemo(() => parseFiltersFromParams(searchParams), [searchParams]);
    const drilldownField = searchParams.get('drilldownField') || undefined;
    const drilldownValue = searchParams.get('drilldownValue') || undefined;
    const granularityParam = searchParams.get('granularity');

    const DRILLDOWN_FIELD_LABELS: Record<string, string> = {
        mjeReclassBucket: 'Reclass Bucket',
        region: 'Region',
        entryType: 'Entry Type',
        userId: 'User',
        posterId: 'Poster',
        currency: 'Currency',
        account: 'Account',
        hfmProduct: 'Category Type',
        department: 'Department',
        hrDepartment: 'HR Department',
        ledgerName: 'Ledger',
        period: 'Period',
        companyName: 'Company',
        manager: 'Manager',
        dollarBucket: 'Dollar Bucket',
    };
    const drilldownFieldLabel = drilldownField
        ? (DRILLDOWN_FIELD_LABELS[drilldownField] ??
           (drilldownField.charAt(0).toUpperCase() + drilldownField.slice(1).replace(/([A-Z])/g, ' $1').trim()))
        : undefined;
    const isReclassDrilldown = drilldownField === 'mjeReclassBucket';
    
    // --- Zustand store (shared with main dashboard) ---
    const granularity = useMJEFilterStore(s => s.granularity);
    const setGranularity = useMJEFilterStore(s => s.setGranularity);
    const dataRange = useMJEFilterStore(s => s.dataRange);
    const setDataRange = useMJEFilterStore(s => s.setDataRange);
    const reversalMode = useMJEFilterStore(s => s.reversalMode);
    const setReversalMode = useMJEFilterStore(s => s.setReversalMode);
    const regionSource = useMJEFilterStore(s => s.regionSource);
    const setRegionSource = useMJEFilterStore(s => s.setRegionSource);
    const datasetType = useMJEFilterStore(s => s.datasetType);

    useEffect(() => {
        const parsedGranularity: Granularity | null =
            granularityParam === 'header' || granularityParam === 'line' || granularityParam === 'batch'
                ? granularityParam
                : null;

        if (parsedGranularity) {
            setGranularity(parsedGranularity);
        } else {
            setGranularity('batch');
        }
    }, [granularityParam, setGranularity]);
    
    // Local filters state — seed from URL params so MultiSelects show pre-applied filters
    const [localFilters, setLocalFilters] = useState<MJEFilters>(() => {
        const seed: MJEFilters = {};
        // Only seed array-based filters that have matching MultiSelects in the filter bar
        if (initialFilters.region?.length) seed.region = initialFilters.region;
        if (initialFilters.entryType?.length) seed.entryType = initialFilters.entryType;
        if (initialFilters.userId?.length) seed.userId = initialFilters.userId;
        if (initialFilters.period?.length) seed.period = initialFilters.period;
        if (initialFilters.year?.length) seed.year = initialFilters.year;
        if (initialFilters.account?.length) seed.account = initialFilters.account;
        if (initialFilters.ledgerName?.length) seed.ledgerName = initialFilters.ledgerName;
        if (initialFilters.currency?.length) seed.currency = initialFilters.currency;
        return seed;
    });
    const [filterOptions, setFilterOptions] = useState<FilterOptions | null>(null);
    
    // State
    const [rows, setRows] = useState<DrilldownRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingPage, setLoadingPage] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [exportingPDF, setExportingPDF] = useState(false);
    const [exportingAllCSV, setExportingAllCSV] = useState(false);
    const [exportAllError, setExportAllError] = useState<string | null>(null);
    const [csvMenuOpen, setCsvMenuOpen] = useState(false);
    const [filtersExpanded, setFiltersExpanded] = useState(false);

    // Pagination state — true page-based pagination (replaces cursor "Load More").
    // `page` is 1-indexed. `totalCount` is the total matching rows/groups for the
    // current filters (only refreshed on filter/pageSize change, cached otherwise).
    const [pageSize, setPageSize] = useState(1000);
    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState<number | null>(null);
    
    // Table state
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const tableRef = useRef<HTMLDivElement>(null);
    const csvMenuRef = useRef<HTMLDivElement>(null);

    // Load filter options once
    useEffect(() => {
        fetchFilterOptions().then(setFilterOptions).catch(console.error);
    }, []);

    // Close the CSV export dropdown when clicking outside of it
    useEffect(() => {
        const onClickOutside = (event: MouseEvent) => {
            if (csvMenuRef.current && !csvMenuRef.current.contains(event.target as Node)) {
                setCsvMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', onClickOutside);
        return () => document.removeEventListener('mousedown', onClickOutside);
    }, []);

    // Build unique options from loaded data for certain fields
    const dataBasedOptions = useMemo(() => {
        const posterIds = [...new Set(rows.map(r => r.poster_id).filter(Boolean))].sort() as string[];
        const headerIds = [...new Set(rows.map(r => r.journal_entry_header_identifier).filter(Boolean))].sort() as string[];
        const postedDates = [...new Set(rows.map(r => r.gl_posted_date_utc?.slice(0, 10)).filter(Boolean))].sort() as string[];
        const periods = [...new Set(rows.map(r => String(r.accounting_period_year_month)).filter(Boolean))].sort() as string[];
        const regions = [...new Set(rows.map(r => r.region).filter(Boolean))].sort() as string[];
        const entryTypes = [...new Set(rows.map(r => r.entry_type).filter(Boolean))].sort() as string[];
        const accounts = [...new Set(rows.map(r => r.account).filter(Boolean))].sort() as string[];
        const ledgers = [...new Set(rows.map(r => r.ledger_name).filter(Boolean))].sort() as string[];
        const companies = [...new Set(rows.map(r => r.company).filter(Boolean))].sort() as string[];
        const currencies = [...new Set(rows.map(r => r.currency).filter(Boolean))].sort() as string[];
        
        return { posterIds, headerIds, postedDates, periods, regions, entryTypes, accounts, ledgers, companies, currencies };
    }, [rows]);

    // Year change handler — auto-fill matching periods (same logic as main dashboard)
    const handleYearChange = useCallback((years: string[]) => {
        setLocalFilters(prev => {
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
                    delete (next as Record<string, unknown>).period;
                }
            } else {
                delete (next as Record<string, unknown>).year;
                delete (next as Record<string, unknown>).period;
            }
            return next;
        });
    }, [filterOptions?.periods]);

    // Narrow available periods to selected years
    const availablePeriods = useMemo(() => {
        const allPeriods = (filterOptions?.periods ?? []).map(String);
        const selectedYears = (localFilters.year as string[]) ?? [];
        const filtered = selectedYears.length === 0
            ? allPeriods
            : allPeriods.filter(p => selectedYears.map(Number).includes(Math.floor(Number(p) / 100)));
        // Sort descending so most recent periods appear first
        return filtered.sort((a, b) => Number(b) - Number(a));
    }, [filterOptions?.periods, localFilters.year]);

    // ---------------------------------------------------------------
    // Ledger Type → Ledger Name dependency (mirrors main dashboard)
    // ---------------------------------------------------------------
    const getLedgerType = (name: string): string => {
        if (name === 'ATM Management Ledger') return 'ATM Management Ledger';
        if (name === 'ATM Consol Hybrid') return 'ATM Consol Hybrid';
        if (name.includes('-PL-')) return 'Primary Ledger';
        if (name.includes('-SL-')) return 'Secondary Ledger';
        return 'Unknown';
    };

    const handleLedgerTypeChange = useCallback((types: string[]) => {
        setLocalFilters(prev => {
            const next = { ...prev };
            if (types.length > 0) {
                next.ledgerType = types;
                const matching = (filterOptions?.ledgerNames ?? [])
                    .filter(n => types.includes(getLedgerType(n)));
                if (matching.length > 0) {
                    next.ledgerName = matching;
                } else {
                    delete (next as Record<string, unknown>).ledgerName;
                }
            } else {
                delete (next as Record<string, unknown>).ledgerType;
                delete (next as Record<string, unknown>).ledgerName;
            }
            return next;
        });
    }, [filterOptions?.ledgerNames]);

    const availableLedgerNames = useMemo(() => {
        const allNames = filterOptions?.ledgerNames ?? [];
        const selectedTypes = (localFilters.ledgerType as string[]) ?? [];
        if (selectedTypes.length === 0) return allNames;
        return allNames.filter(n => selectedTypes.includes(getLedgerType(n)));
    }, [filterOptions?.ledgerNames, localFilters.ledgerType]);

    // Effective filters: merge initial + local + store toggles
    const effectiveFilters = useMemo(() => {
        const base: MJEFilters = { ...initialFilters, ...localFilters };
        if (reversalMode !== 'include') {
            base.includeReversals = reversalMode;
        }
        if (regionSource !== 'company') {
            base.regionSource = regionSource;
        }
        return base;
    }, [initialFilters, localFilters, reversalMode, regionSource]);

    // Total pages for the current filter set, derived from the cached total count.
    // Null while the count hasn't been fetched yet (e.g. mid-load).
    const totalPages = totalCount != null ? Math.max(1, Math.ceil(totalCount / pageSize)) : null;

    // Fetch page 1 whenever filters, drilldown target, granularity, or page size change.
    // Page size changes intentionally reset back to page 1 (standard pagination UX).
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        setRows([]);
        setPage(1);
        setTotalCount(null);

        fetchDrilldownData(effectiveFilters, drilldownField, drilldownValue, 0, pageSize, granularity)
            .then(result => {
                if (cancelled) return;
                setRows(result.rows);
                setHasMore(result.hasMore);
                setTotalCount(result.totalEstimate);
            })
            .catch(err => {
                if (cancelled) return;
                console.error('Drilldown fetch error:', err);
                setError(err.message || 'Failed to load data');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        
        return () => { cancelled = true; };
    }, [effectiveFilters, drilldownField, drilldownValue, granularity, pageSize]);

    // Navigate to an arbitrary page (Prev/Next/First/Last/direct jump). Replaces
    // the current rows outright — this is real pagination, not "load more".
    const goToPage = useCallback(async (targetPage: number) => {
        if (loadingPage) return;
        const clamped = Math.max(1, totalPages != null ? Math.min(targetPage, totalPages) : targetPage);
        if (clamped === page) return;

        setLoadingPage(true);
        setError(null);
        try {
            const offset = (clamped - 1) * pageSize;
            const result = await fetchDrilldownData(effectiveFilters, drilldownField, drilldownValue, offset, pageSize, granularity);
            setRows(result.rows);
            setHasMore(result.hasMore);
            setPage(clamped);
            if (result.totalEstimate != null) setTotalCount(result.totalEstimate);
        } catch (err: unknown) {
            console.error('Page navigation error:', err);
            setError(err instanceof Error ? err.message : 'Failed to load page');
        } finally {
            setLoadingPage(false);
        }
    }, [effectiveFilters, drilldownField, drilldownValue, granularity, pageSize, page, totalPages, loadingPage]);

    // Filter update helpers
    const updateArrayFilter = useCallback((key: keyof MJEFilters, vals: string[]) => {
        setLocalFilters(prev => {
            const next = { ...prev };
            if (vals.length) {
                (next as Record<string, unknown>)[key] = vals;
            } else {
                delete (next as Record<string, unknown>)[key];
            }
            return next;
        });
    }, []);

    // Table columns — columnHelper is stable (no component state dependency)

    // Header-level columns (grouped by header name)
    const headerColumns = useMemo(() => [
        columnHelper.accessor('poster_id', {
            header: 'Created By',
            cell: info => {
                const row = info.row.original;
                const name = row.poster_name;
                const id = info.getValue();
                if (name) return `${name}${id ? ` (${id})` : ''}`;
                return id || '—';
            },
            filterFn: 'includesString',
        }),
        columnHelper.accessor('journal_entry_header_name', {
            header: 'Header Name',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
            minSize: 300,
        }),
        columnHelper.accessor('gl_posted_date_utc', {
            header: 'Posted Date',
            cell: info => info.getValue()?.slice(0, 10) || '—',
            size: 90,
            maxSize: 100,
        }),
        columnHelper.accessor('accounting_period_year_month', {
            header: 'Period',
            cell: info => fmtInt(info.getValue()),
            filterFn: 'includesString',
            size: 70,
            maxSize: 80,
        }),
        columnHelper.accessor('region', {
            header: 'Region',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        // entry_type & account removed from header view:
        // A single header can have lines with different entry types / accounts,
        // but header-level aggregation only picks one arbitrary value.
        // columnHelper.accessor('entry_type', { ... }),
        // columnHelper.accessor('account', { ... }),
        columnHelper.accessor('ledger_name', {
            header: 'Ledger',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('company', {
            header: 'Company',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('currency', {
            header: 'Currency',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
            size: 70,
            maxSize: 80,
        }),
        columnHelper.accessor('debit_usd', {
            header: 'Debit (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('credit_usd', {
            header: 'Credit (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('net_usd', {
            header: 'Net (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('line_count', {
            header: 'Lines',
            cell: info => fmtNum(info.getValue() ?? 0),
        }),
        columnHelper.accessor('approver_count', {
            header: 'Approvers',
            cell: info => {
                const val = info.getValue();
                if (val === -1 || val === null || val === undefined) {
                    return <span className="text-gray-400 italic text-xs">Data N/A</span>;
                }
                return (
                    <span className={val > 0 ? 'text-green-700 font-medium' : 'text-red-600 font-medium'}>
                        {val}
                    </span>
                );
            },
        }),
        columnHelper.accessor('approver_names', {
            header: 'Approver Names (in order)',
            cell: info => {
                const val = info.getValue();
                if (!val) return <span className="text-gray-400 italic">—</span>;
                return <span className="text-sm">{val}</span>;
            },
            minSize: 250,
        }),
    ], [isReclassDrilldown]);

    // Line-level columns (raw rows)
    const lineColumns = useMemo(() => [
        columnHelper.accessor('poster_id', {
            header: 'Created By',
            cell: info => {
                const row = info.row.original;
                const name = row.poster_name;
                const id = info.getValue();
                if (name) return `${name}${id ? ` (${id})` : ''}`;
                return id || '—';
            },
            filterFn: 'includesString',
        }),
        columnHelper.accessor('journal_entry_header_name', {
            header: 'Header Name',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
            minSize: 300,
        }),
        // Batch Name & Category are placed immediately next to Header Name
        // (rather than at the end of the reclass-only block below) per user request.
        ...(isReclassDrilldown ? [
            columnHelper.accessor('journal_entry_batch_name', {
                header: 'Batch Name',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
                minSize: 250,
            }),
            columnHelper.accessor('hfm_product_revenue_short_name', {
                header: 'Category',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
        ] : []),
        columnHelper.accessor('gl_posted_date_utc', {
            header: 'Posted Date',
            cell: info => info.getValue()?.slice(0, 10) || '—',
            size: 90,
            maxSize: 100,
        }),
        columnHelper.accessor('accounting_period_year_month', {
            header: 'Period',
            cell: info => fmtInt(info.getValue()),
            filterFn: 'includesString',
            size: 70,
            maxSize: 80,
        }),
        columnHelper.accessor('region', {
            header: 'Region',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('entry_type', {
            header: 'Entry Type',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
            size: 100,
            maxSize: 120,
        }),
        columnHelper.accessor('account', {
            header: 'Account',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('ledger_name', {
            header: 'Ledger',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('company', {
            header: 'Company',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        ...(isReclassDrilldown ? [
            columnHelper.accessor('company_code', {
                header: 'Company Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
            columnHelper.accessor('department_code', {
                header: 'Department Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
            columnHelper.accessor('natural_account_code', {
                header: 'Natural Account Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
            columnHelper.accessor('analysis_code', {
                header: 'Analysis Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
            columnHelper.accessor('industry_code', {
                header: 'Industry Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
            columnHelper.accessor('geography_code', {
                header: 'Geography Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
            columnHelper.accessor('intercompany_code', {
                header: 'Intercompany Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
            columnHelper.accessor('business_segment_code', {
                header: 'Business Segment Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
            columnHelper.accessor('future2_code', {
                header: 'Future2 Code',
                cell: info => info.getValue() || '—',
                filterFn: 'includesString',
            }),
        ] : []),
        columnHelper.accessor('currency', {
            header: 'Currency',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
            size: 70,
            maxSize: 80,
        }),
        columnHelper.accessor('debit_usd', {
            header: 'Debit (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('credit_usd', {
            header: 'Credit (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('net_usd', {
            header: 'Net (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('description', {
            header: 'Line Description',
            cell: info => {
                const val = info.getValue();
                return val ? (val.length > 40 ? `${val.slice(0, 40)}...` : val) : '—';
            },
            filterFn: 'includesString',
        }),
        columnHelper.accessor('approver_count', {
            header: 'Approvers',
            cell: info => {
                const val = info.getValue();
                if (val === -1 || val === null || val === undefined) {
                    return <span className="text-gray-400 italic text-xs">Data N/A</span>;
                }
                return (
                    <span className={val > 0 ? 'text-green-700 font-medium' : 'text-red-600 font-medium'}>
                        {val}
                    </span>
                );
            },
        }),
        columnHelper.accessor('approver_names', {
            header: 'Approver Names (in order)',
            cell: info => {
                const val = info.getValue();
                if (!val) return <span className="text-gray-400 italic">—</span>;
                return <span className="text-sm">{val}</span>;
            },
            minSize: 250,
        }),
    ], [isReclassDrilldown]);

    // Batch-level columns (grouped by batch name)
    const batchColumns = useMemo(() => [
        columnHelper.accessor('poster_id', {
            header: 'Created By',
            cell: info => {
                const row = info.row.original;
                const name = row.poster_name;
                const id = info.getValue();
                if (name) return `${name}${id ? ` (${id})` : ''}`;
                return id || '—';
            },
            filterFn: 'includesString',
        }),
        columnHelper.accessor('journal_entry_batch_name', {
            header: 'Batch Name',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
            minSize: 300,
        }),
        columnHelper.accessor('gl_posted_date_utc', {
            header: 'Posted Date',
            cell: info => info.getValue()?.slice(0, 10) || '—',
            size: 90,
            maxSize: 100,
        }),
        columnHelper.accessor('accounting_period_year_month', {
            header: 'Period',
            cell: info => fmtInt(info.getValue()),
            filterFn: 'includesString',
            size: 70,
            maxSize: 80,
        }),
        columnHelper.accessor('region', {
            header: 'Region',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('ledger_name', {
            header: 'Ledger',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('company', {
            header: 'Company',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('currency', {
            header: 'Currency',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
            size: 70,
            maxSize: 80,
        }),
        columnHelper.accessor('debit_usd', {
            header: 'Debit (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('credit_usd', {
            header: 'Credit (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('net_usd', {
            header: 'Net (USD)',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('line_count', {
            header: 'Lines',
            cell: info => fmtNum(info.getValue() ?? 0),
        }),
        columnHelper.accessor('approver_count', {
            header: 'Approvers',
            cell: info => {
                const val = info.getValue();
                if (val === -1 || val === null || val === undefined) {
                    return <span className="text-gray-400 italic text-xs">Data N/A</span>;
                }
                return (
                    <span className={val > 0 ? 'text-green-700 font-medium' : 'text-red-600 font-medium'}>
                        {val}
                    </span>
                );
            },
        }),
        columnHelper.accessor('approver_names', {
            header: 'Approver Names (in order)',
            cell: info => {
                const val = info.getValue();
                if (!val) return <span className="text-gray-400 italic">—</span>;
                return <span className="text-sm">{val}</span>;
            },
            minSize: 250,
        }),
    ], [isReclassDrilldown]);

    const columns = granularity === 'batch' ? batchColumns : granularity === 'header' ? headerColumns : lineColumns;

    const table = useReactTable({
        data: rows,
        columns,
        state: { sorting, columnFilters },
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
    });

    // Shared column definitions for CSV export — used by both "Export Current
    // Page" and "Export All Matching Rows" so the two stay in sync.
    const csvColumns = useMemo(() => (
        granularity === 'line'
            ? [
                { key: 'poster_name', header: 'Created By' },
                { key: 'poster_id', header: 'Creator ID' },
                { key: 'journal_entry_header_name', header: 'Header Name' },
                ...(isReclassDrilldown ? [
                    { key: 'journal_entry_batch_name', header: 'Batch Name' },
                    { key: 'hfm_product_revenue_short_name', header: 'Category' },
                ] : []),
                { key: 'gl_posted_date_utc', header: 'Posted Date' },
                { key: 'accounting_period_year_month', header: 'Period' },
                { key: 'region', header: 'Region' },
                { key: 'entry_type', header: 'Entry Type' },
                { key: 'account', header: 'Account' },
                { key: 'ledger_name', header: 'Ledger' },
                { key: 'company', header: 'Company' },
                ...(isReclassDrilldown ? [
                    { key: 'company_code', header: 'Company Code' },
                    { key: 'department_code', header: 'Department Code' },
                    { key: 'natural_account_code', header: 'Natural Account Code' },
                    { key: 'analysis_code', header: 'Analysis Code' },
                    { key: 'industry_code', header: 'Industry Code' },
                    { key: 'geography_code', header: 'Geography Code' },
                    { key: 'intercompany_code', header: 'Intercompany Code' },
                    { key: 'business_segment_code', header: 'Business Segment Code' },
                    { key: 'future2_code', header: 'Future2 Code' },
                ] : []),
                { key: 'currency', header: 'Currency' },
                { key: 'debit_usd', header: 'Debit (USD)' },
                { key: 'credit_usd', header: 'Credit (USD)' },
                { key: 'net_usd', header: 'Net (USD)' },
                { key: 'description', header: 'Line Description' },
                { key: 'approver_count', header: 'Approvers' },
                { key: 'approver_names', header: 'Approver Names (in order)' },
            ]
            : granularity === 'batch'
            ? [
                { key: 'poster_name', header: 'Created By' },
                { key: 'poster_id', header: 'Creator ID' },
                { key: 'journal_entry_batch_name', header: 'Batch Name' },
                { key: 'gl_posted_date_utc', header: 'Posted Date' },
                { key: 'accounting_period_year_month', header: 'Period' },
                { key: 'region', header: 'Region' },
                { key: 'ledger_name', header: 'Ledger' },
                { key: 'company', header: 'Company' },
                { key: 'currency', header: 'Currency' },
                { key: 'debit_usd', header: 'Debit (USD)' },
                { key: 'credit_usd', header: 'Credit (USD)' },
                { key: 'net_usd', header: 'Net (USD)' },
                { key: 'line_count', header: 'Lines' },
                { key: 'approver_count', header: 'Approvers' },
                { key: 'approver_names', header: 'Approver Names (in order)' },
            ]
            : [
                { key: 'poster_name', header: 'Created By' },
                { key: 'poster_id', header: 'Creator ID' },
                { key: 'journal_entry_header_name', header: 'Header Name' },
                { key: 'gl_posted_date_utc', header: 'Posted Date' },
                { key: 'accounting_period_year_month', header: 'Period' },
                { key: 'region', header: 'Region' },
                { key: 'ledger_name', header: 'Ledger' },
                { key: 'company', header: 'Company' },
                { key: 'currency', header: 'Currency' },
                { key: 'debit_usd', header: 'Debit (USD)' },
                { key: 'credit_usd', header: 'Credit (USD)' },
                { key: 'net_usd', header: 'Net (USD)' },
                { key: 'line_count', header: 'Lines' },
                { key: 'approver_count', header: 'Approvers' },
                { key: 'approver_names', header: 'Approver Names (in order)' },
            ]
    ), [granularity, isReclassDrilldown]);

    // Base filename (date-stamped) shared by both CSV export variants and PDF export.
    const exportFilenameBase = useMemo(() => (
        `mje-drilldown-${(drilldownFieldLabel || 'all').toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}`
    ), [drilldownFieldLabel]);

    // Export handlers
    // "Export Current Page" — exports exactly what's loaded/visible right now (no extra request).
    const handleExportCSV = useCallback(() => {
        const dataToExport = table.getFilteredRowModel().rows.map(r => r.original);
        exportToCSV(dataToExport, exportFilenameBase, csvColumns);
        setCsvMenuOpen(false);
    }, [table, exportFilenameBase, csvColumns]);

    // "Export All Matching Rows" — fetches every row for the current filters directly
    // from the server (capped at MAX_EXPORT_ALL_ROWS) and exports it straight to CSV,
    // without ever loading it into the on-screen table.
    const handleExportAllCSV = useCallback(async () => {
        if (exportingAllCSV) return;
        setExportingAllCSV(true);
        setExportAllError(null);
        try {
            const result = await fetchDrilldownData(
                effectiveFilters, drilldownField, drilldownValue, 0, MAX_EXPORT_ALL_ROWS, granularity, true
            );
            exportToCSV(result.rows, `${exportFilenameBase}-all`, csvColumns);
            setCsvMenuOpen(false);
        } catch (err: unknown) {
            console.error('Export all rows failed:', err);
            setExportAllError(err instanceof Error ? err.message : 'Failed to export all matching rows');
        } finally {
            setExportingAllCSV(false);
        }
    }, [effectiveFilters, drilldownField, drilldownValue, granularity, exportFilenameBase, csvColumns, exportingAllCSV]);

    const handleExportPDF = useCallback(async () => {
        if (!tableRef.current || exportingPDF) return;
        setExportingPDF(true);
        try {
            await exportToPDF(tableRef.current, exportFilenameBase, {
                title: `MJE Drilldown: ${drilldownFieldLabel ? `${drilldownFieldLabel} = ${drilldownValue}` : 'All Data'}`,
                orientation: 'landscape',
                format: 'a3',
            });
        } catch (err) {
            console.error('PDF export failed:', err);
        } finally {
            setExportingPDF(false);
        }
    }, [drilldownFieldLabel, drilldownValue, exportFilenameBase, exportingPDF]);

    // Active filter count
    const activeFilterCount = Object.values(localFilters).filter(v =>
        Array.isArray(v) ? v.length > 0 : Boolean(v),
    ).length;

    // Build active-filter tags so the user sees exactly what data is being displayed
    // Show only filters that DON'T have a matching MultiSelect in the filter bar.
    // Filters with MultiSelects (region, entryType, userId, period, account, ledgerName, currency)
    // are already visible as selected items in the filter bar dropdowns.
    const activeInitialFilterTags = useMemo(() => {
        const tags: { label: string; value: string }[] = [];
        if (initialFilters.dateFrom && initialFilters.dateTo)
            tags.push({ label: 'Date Range', value: `${initialFilters.dateFrom} to ${initialFilters.dateTo}` });
        else if (initialFilters.dateFrom) tags.push({ label: 'From', value: initialFilters.dateFrom });
        else if (initialFilters.dateTo) tags.push({ label: 'To', value: initialFilters.dateTo });
        if (initialFilters.hfmProduct?.length) tags.push({ label: 'Category Type', value: initialFilters.hfmProduct.join(', ') });
        if (initialFilters.year?.length) tags.push({ label: 'Year', value: initialFilters.year.join(', ') });
        if (initialFilters.ledgerType?.length) tags.push({ label: 'Ledger Type', value: initialFilters.ledgerType.join(', ') });
        if (initialFilters.dollarBucket) {
            // Show which column was used for bucketing (if specified)
            const colLabel = initialFilters.dollarBucketColumn && initialFilters.dollarBucketColumn !== 'net'
                ? ` (${initialFilters.dollarBucketColumn.charAt(0).toUpperCase() + initialFilters.dollarBucketColumn.slice(1)})`
                : '';
            tags.push({ label: `Dollar Bucket${colLabel}`, value: initialFilters.dollarBucket });
        }
        if (drilldownField && drilldownValue) {
            const label = drilldownField === 'mjeReclassBucket'
                ? 'Reclass Bucket'
                : drilldownField === 'manager'
                    ? 'Manager'
                    : drilldownField.charAt(0).toUpperCase() + drilldownField.slice(1).replace(/([A-Z])/g, ' $1').trim();
            tags.push({ label, value: drilldownValue });
        }
        return tags;
    }, [initialFilters, drilldownField, drilldownValue]);

    return (
        <div className="min-h-screen bg-gray-100">
            {/* ---- Top bar (ARCS-style sticky header) ---- */}
            <div className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-700 shadow sticky top-0 z-50">
                <div className="w-full px-4 sm:px-6 lg:px-8 py-3">
                    <div className="flex items-center justify-between relative">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => navigate('/reconciliation/mje')}
                                className="text-white/70 hover:text-white p-2 rounded-md hover:bg-white/10 transition-colors"
                                title="Back to Manual Journal Entries"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-lg font-bold text-white">{datasetType === 'catm' ? 'CATM' : 'NCR'} MJE Drilldown</h1>
                                {activeInitialFilterTags.length > 0 ? (
                                    <div className="flex flex-wrap gap-1.5 mt-1">
                                        {activeInitialFilterTags.slice(0, 3).map((tag, i) => (
                                            <span key={i} className="bg-white/15 rounded-full px-2 py-0.5 text-[10px] text-white">
                                                {tag.label}: {tag.value}
                                            </span>
                                        ))}
                                        {activeInitialFilterTags.length > 3 && (
                                            <span className="text-[10px] text-white/70">+{activeInitialFilterTags.length - 3} more</span>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-xs text-white/60">All Journal Entries</p>
                                )}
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
                        <div className="flex items-center gap-2.5">
                            {/* CSV export — dropdown: current page vs. every matching row */}
                            <div className="relative" ref={csvMenuRef}>
                                <button
                                    onClick={() => setCsvMenuOpen(o => !o)}
                                    disabled={rows.length === 0}
                                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg text-white bg-white/10 hover:bg-white/20 border border-white/15 shadow-sm hover:shadow-md transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/10 disabled:shadow-none"
                                >
                                    <FiGrid className="w-4 h-4" />
                                    CSV
                                    <FiChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform duration-200 ${csvMenuOpen ? 'rotate-180' : ''}`} />
                                </button>

                                {csvMenuOpen && (
                                    <div className="absolute right-0 mt-2 w-72 rounded-xl border border-gray-200 bg-white shadow-xl overflow-hidden z-50 text-left">
                                        <button
                                            type="button"
                                            onClick={handleExportCSV}
                                            className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-indigo-50/70 transition-colors"
                                        >
                                            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex-shrink-0">
                                                <FiGrid className="w-4 h-4" />
                                            </span>
                                            <span>
                                                <span className="block text-sm font-semibold text-gray-900">Export Current Page</span>
                                                <span className="block text-xs text-gray-500 mt-0.5">{fmtNum(rows.length)} loaded row{rows.length === 1 ? '' : 's'}</span>
                                            </span>
                                        </button>
                                        <div className="h-px bg-gray-100 mx-2" />
                                        <button
                                            type="button"
                                            onClick={handleExportAllCSV}
                                            disabled={exportingAllCSV}
                                            className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-indigo-50/70 transition-colors disabled:opacity-60 disabled:cursor-wait"
                                        >
                                            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex-shrink-0">
                                                {exportingAllCSV
                                                    ? <span className="w-3.5 h-3.5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                                                    : <FiDownload className="w-4 h-4" />}
                                            </span>
                                            <span>
                                                <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                                                    Export All Matching Rows
                                                    {totalCount != null && totalCount > MAX_EXPORT_ALL_ROWS && (
                                                        <span title={`Truncated at ${fmtNum(MAX_EXPORT_ALL_ROWS)} rows — narrow your filters to export everything`}>
                                                            <FiAlertTriangle className="w-3 h-3 text-red-500" />
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="block text-xs text-gray-500 mt-0.5">
                                                    {exportingAllCSV
                                                        ? 'Fetching all matching rows…'
                                                        : totalCount != null
                                                            ? `${fmtNum(Math.min(totalCount, MAX_EXPORT_ALL_ROWS))} rows${totalCount > MAX_EXPORT_ALL_ROWS ? ` (capped at ${fmtNum(MAX_EXPORT_ALL_ROWS)})` : ''}`
                                                            : `Up to ${fmtNum(MAX_EXPORT_ALL_ROWS)} rows`}
                                                </span>
                                            </span>
                                        </button>
                                        {exportAllError && (
                                            <div className="px-4 py-2 text-xs text-red-600 bg-red-50 border-t border-red-100">
                                                {exportAllError}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* PDF export — single button (exports current view only) */}
                            <button
                                onClick={handleExportPDF}
                                disabled={rows.length === 0 || exportingPDF}
                                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg text-white bg-white/10 hover:bg-white/20 border border-white/15 shadow-sm hover:shadow-md transition-all duration-150 disabled:opacity-40 disabled:cursor-wait disabled:hover:bg-white/10 disabled:shadow-none"
                            >
                                {exportingPDF ? (
                                    <>
                                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        Exporting…
                                    </>
                                ) : (
                                    <>
                                        <FiFileText className="w-4 h-4" />
                                        PDF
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
                                onClick={(e) => { e.stopPropagation(); setLocalFilters({}); }}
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
                                    <MJEFilterDropdowns
                                        filters={localFilters}
                                        filterOptions={filterOptions}
                                        updateArrayFilter={updateArrayFilter}
                                        availablePeriods={availablePeriods}
                                        availableLedgerNames={availableLedgerNames}
                                        onYearChange={handleYearChange}
                                        onLedgerTypeChange={handleLedgerTypeChange}
                                        dataBasedOptions={dataBasedOptions}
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
                                                onClick={() => setGranularity('batch')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    granularity === 'batch'
                                                        ? 'bg-violet-600 text-white shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Batch
                                            </button>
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

                                    {/* Region Source Toggle */}
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Region Source</label>
                                        <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                                            <button
                                                onClick={() => setRegionSource('company')}
                                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                                    regionSource === 'company'
                                                        ? 'bg-white text-indigo-700 shadow-sm'
                                                        : 'text-gray-600 hover:text-gray-900'
                                                }`}
                                            >
                                                Hierarchy
                                            </button>
                                            <button
                                                onClick={() => setRegionSource('ledger')}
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
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Main content */}
            <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
                {loading ? (
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 80 }}>
                        <div style={{
                            width: 48, height: 48, border: '4px solid #e5e7eb', borderTopColor: '#1e3a5f',
                            borderRadius: '50%', animation: 'spin 0.8s linear infinite',
                        }} />
                        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                    </div>
                ) : error ? (
                    <div style={{
                        background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12,
                        padding: 24, color: '#dc2626', textAlign: 'center',
                    }}>
                        <strong>Error:</strong> {error}
                    </div>
                ) : rows.length === 0 ? (
                    <div style={{
                        background: '#fff', borderRadius: 16, padding: 48,
                        textAlign: 'center', color: '#94a3b8', fontSize: 16,
                        boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                    }}>
                        No data found for the selected criteria.
                    </div>
                ) : (
                    <div style={{
                        background: '#fff', borderRadius: 16, padding: 24,
                        boxShadow: '0 2px 12px rgba(0,0,0,0.06)', border: '1px solid #e8eaed',
                    }}>
                        {/* Summary */}
                        <div style={{
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid #f1f5f9',
                        }}>
                            <div style={{ fontSize: 14, color: '#64748b' }}>
                                {(() => {
                                    const unit = granularity === 'header' ? 'headers' : granularity === 'batch' ? 'batches' : 'rows';
                                    const startIdx = (page - 1) * pageSize + 1;
                                    const endIdx = startIdx + rows.length - 1;
                                    return (
                                        <span>
                                            <strong style={{ color: '#1e293b' }}>{fmtNum(startIdx)}–{fmtNum(endIdx)}</strong>
                                            {totalCount != null && <span> of <strong style={{ color: '#1e293b' }}>{fmtNum(totalCount)}</strong></span>} {unit}
                                        </span>
                                    );
                                })()}
                                {columnFilters.length > 0 && (
                                    <span> · <strong>{fmtNum(table.getFilteredRowModel().rows.length)}</strong> shown after filters</span>
                                )}
                            </div>
                            {columnFilters.length > 0 && (
                                <button
                                    onClick={() => setColumnFilters([])}
                                    style={{
                                        padding: '6px 14px', borderRadius: 6,
                                        border: '1px solid #e5e7eb', background: '#f8fafc',
                                        fontSize: 12, cursor: 'pointer', color: '#64748b',
                                    }}
                                >
                                    Clear Column Filters
                                </button>
                            )}
                        </div>

                        {/* Table */}
                        <div ref={tableRef} style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                                    {table.getHeaderGroups().map((hg: HeaderGroup<DrilldownRow>) => (
                                        <React.Fragment key={hg.id}>
                                            {/* Header row */}
                                            <tr>
                                                {hg.headers.map((header: Header<DrilldownRow, unknown>) => (
                                                    <th
                                                        key={header.id}
                                                        onClick={header.column.getToggleSortingHandler()}
                                                        style={{
                                                            padding: '10px 12px', textAlign: 'left',
                                                            borderBottom: '1px solid #e2e8f0', cursor: 'pointer',
                                                            background: '#f8fafc', fontWeight: 700, color: '#334155',
                                                            whiteSpace: 'nowrap', userSelect: 'none', fontSize: 11,
                                                        }}
                                                    >
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                            {flexRender(header.column.columnDef.header, header.getContext())}
                                                            {header.column.getCanSort() && (
                                                                <span style={{ display: 'inline-flex', flexDirection: 'column', lineHeight: 0 }}>
                                                                    <svg width="8" height="6" viewBox="0 0 8 6" style={{ marginBottom: 1 }}>
                                                                        <path d="M4 0L7.5 5.5H0.5L4 0Z" fill={header.column.getIsSorted() === 'asc' ? '#4338ca' : '#cbd5e1'} />
                                                                    </svg>
                                                                    <svg width="8" height="6" viewBox="0 0 8 6" style={{ marginTop: 1 }}>
                                                                        <path d="M4 6L0.5 0.5H7.5L4 6Z" fill={header.column.getIsSorted() === 'desc' ? '#4338ca' : '#cbd5e1'} />
                                                                    </svg>
                                                                </span>
                                                            )}
                                                        </span>
                                                    </th>
                                                ))}
                                            </tr>
                                            {/* Filter row */}
                                            <tr>
                                                {hg.headers.map((header: Header<DrilldownRow, unknown>) => (
                                                    <th key={`filter-${header.id}`} style={{
                                                        padding: '6px 8px', background: '#fafbfc',
                                                        borderBottom: '2px solid #e2e8f0',
                                                        boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                                                    }}>
                                                        {header.column.getCanFilter() && (
                                                            <input
                                                                type="text"
                                                                placeholder="Search..."
                                                                value={(header.column.getFilterValue() as string) || ''}
                                                                onChange={e => header.column.setFilterValue(e.target.value)}
                                                                style={{
                                                                    padding: '6px 10px',
                                                                    borderRadius: 6,
                                                                    border: '1px solid #e5e7eb',
                                                                    fontSize: 11,
                                                                    width: '100%',
                                                                    boxSizing: 'border-box',
                                                                    outline: 'none',
                                                                }}
                                                                onClick={e => e.stopPropagation()}
                                                            />
                                                        )}
                                                    </th>
                                                ))}
                                            </tr>
                                        </React.Fragment>
                                    ))}
                                </thead>
                                <tbody>
                                    {table.getRowModel().rows.map((row: Row<DrilldownRow>, idx: number) => (
                                        <tr
                                            key={row.id}
                                            style={{
                                                borderBottom: '1px solid #f1f5f9',
                                                background: idx % 2 === 0 ? '#ffffff' : '#fafbfc',
                                                transition: 'background 0.1s',
                                            }}
                                            onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.background = '#f0f4ff'; }}
                                            onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.background = idx % 2 === 0 ? '#ffffff' : '#fafbfc'; }}
                                        >
                                            {row.getVisibleCells().map(cell => (
                                                <td key={cell.id} style={{ padding: '8px 12px', color: '#475569' }}>
                                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination controls */}
                        <div className="flex justify-between items-center flex-wrap gap-3 mt-5 pt-4 border-t border-gray-100">
                            {/* Page size selector */}
                            <div className="flex items-center gap-2 text-[13px] text-gray-500">
                                <span>Rows per page:</span>
                                <select
                                    value={pageSize}
                                    disabled={loadingPage}
                                    onChange={(e) => setPageSize(Number(e.target.value))}
                                    className="px-2.5 py-1.5 rounded-lg border border-gray-300 text-[13px] text-gray-700 bg-white cursor-pointer hover:border-gray-400 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {PAGE_SIZE_OPTIONS.map(size => (
                                        <option key={size} value={size}>{fmtNum(size)}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Page navigation */}
                            <div className="inline-flex items-center gap-1 bg-gray-50 rounded-full p-1 border border-gray-200">
                                <button
                                    onClick={() => goToPage(1)}
                                    disabled={loadingPage || page <= 1}
                                    title="First page"
                                    className="p-1.5 rounded-full text-gray-500 hover:bg-white hover:text-indigo-700 hover:shadow-sm transition-all disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:shadow-none"
                                >
                                    <FiChevronsLeft className="w-4 h-4" />
                                </button>
                                <button
                                    onClick={() => goToPage(page - 1)}
                                    disabled={loadingPage || page <= 1}
                                    title="Previous page"
                                    className="p-1.5 rounded-full text-gray-500 hover:bg-white hover:text-indigo-700 hover:shadow-sm transition-all disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:shadow-none"
                                >
                                    <FiChevronLeft className="w-4 h-4" />
                                </button>
                                <span className="px-3 text-[13px] font-semibold text-gray-700 min-w-[120px] text-center">
                                    {loadingPage ? 'Loading…' : `Page ${fmtNum(page)}${totalPages != null ? ` of ${fmtNum(totalPages)}` : ''}`}
                                </span>
                                <button
                                    onClick={() => goToPage(page + 1)}
                                    disabled={loadingPage || (totalPages != null ? page >= totalPages : !hasMore)}
                                    title="Next page"
                                    className="p-1.5 rounded-full text-gray-500 hover:bg-white hover:text-indigo-700 hover:shadow-sm transition-all disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:shadow-none"
                                >
                                    <FiChevronRight className="w-4 h-4" />
                                </button>
                                <button
                                    onClick={() => totalPages != null && goToPage(totalPages)}
                                    disabled={loadingPage || totalPages == null || page >= totalPages}
                                    title="Last page"
                                    className="p-1.5 rounded-full text-gray-500 hover:bg-white hover:text-indigo-700 hover:shadow-sm transition-all disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:shadow-none"
                                >
                                    <FiChevronsRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MJEDrilldown;
