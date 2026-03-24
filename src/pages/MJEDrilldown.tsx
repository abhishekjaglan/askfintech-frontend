/**
 * MJE Drilldown Page
 * 
 * Displays raw MJE data rows with keyset pagination. Users arrive here
 * by clicking on chart elements (regions, accounts, etc.) from the dashboard.
 * 
 * Features:
 * - Cursor-based "Load More" pagination (1000 rows per page)
 * - Dropdown filters for key fields (matching main dashboard)
 * - Client-side column filters on loaded data
 * - Sortable columns
 * - Export to CSV/PDF
 * - Back button to return to dashboard
 * - Scrollable layout
 */

import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    useReactTable, getCoreRowModel, getSortedRowModel,
    getFilteredRowModel, flexRender, createColumnHelper,
    type SortingState, type ColumnFiltersState,
    type HeaderGroup, type Header, type Row,
} from '@tanstack/react-table';
import {
    fetchDrilldownData,
    fetchFilterOptions,
    type MJEFilters,
    type DrilldownRow,
    type FilterOptions,
    type Granularity,
} from '../services/mjeAnalyticsApi';
import { exportToCSV, exportToPDF } from '../utils/exportUtils';

// -------------------------------------------------------------------
// Styling constants (matching dashboard cards)
// -------------------------------------------------------------------

const headerStyle: React.CSSProperties = {
    background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)',
    padding: '14px 28px',
    color: '#fff',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
    position: 'sticky' as const,
    top: 0,
    zIndex: 50,
};

const btnStyle: React.CSSProperties = {
    padding: '10px 20px',
    borderRadius: 10,
    border: 'none',
    background: 'rgba(255,255,255,0.15)',
    color: '#fff',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    transition: 'all 0.2s',
};

const pageBtnStyle: React.CSSProperties = {
    padding: '10px 24px',
    borderRadius: 10,
    border: '1px solid #d1d5db',
    background: '#ffffff',
    fontSize: 14,
    cursor: 'pointer',
    color: '#374151',
    fontWeight: 600,
    transition: 'all 0.2s',
};

const inputStyle: React.CSSProperties = {
    padding: '7px 12px',
    borderRadius: 8,
    border: '1px solid #d1d5db',
    background: '#ffffff',
    fontSize: 12,
    color: '#374151',
    outline: 'none',
    minWidth: 110,
    transition: 'border-color 0.15s, box-shadow 0.15s',
};

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

const fmtUSD = (n: number) => {
    if (n == null || isNaN(n)) return '$0.00';
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(n);
};

// Format integer without commas (for IDs and Period)
const fmtInt = (n: number | string) => {
    if (n == null) return '—';
    const num = typeof n === 'string' ? parseInt(n, 10) : n;
    if (isNaN(num)) return '—';
    return String(Math.floor(num));
};

const fmtNum = (n: number) => (n == null || isNaN(n) ? '0' : n.toLocaleString());

// Stable column helper — defined at module level to avoid useMemo dependency warnings
const columnHelper = createColumnHelper<DrilldownRow>();

// -------------------------------------------------------------------
// Multi-select dropdown primitive (matching dashboard)
// -------------------------------------------------------------------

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

/**
 * Parse filters from URL search params.
 * Multi-select values are stored as comma-separated strings.
 */
function parseFiltersFromParams(params: URLSearchParams): MJEFilters {
    const filters: MJEFilters = {};
    const get = (k: string) => params.get(k)?.split(',').filter(Boolean);
    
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
    filters.dollarBucket = params.get('dollarBucket') || undefined;
    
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
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [nextCursor, setNextCursor] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [exporting, setExporting] = useState(false);
    const [granularity, setGranularity] = useState<Granularity>('header');
    
    // Table state
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const tableRef = useRef<HTMLDivElement>(null);

    // Load filter options once
    useEffect(() => {
        fetchFilterOptions().then(setFilterOptions).catch(console.error);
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

    // Effective filters: merge initial + local
    const effectiveFilters = useMemo(() => {
        return { ...initialFilters, ...localFilters };
    }, [initialFilters, localFilters]);

    // Fetch data when filters change
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        setRows([]);
        setNextCursor(null);
        
        fetchDrilldownData(effectiveFilters, drilldownField, drilldownValue, null, 1000, granularity)
            .then(result => {
                if (cancelled) return;
                setRows(result.rows);
                setHasMore(result.hasMore);
                setNextCursor(result.nextCursor);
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
    }, [effectiveFilters, drilldownField, drilldownValue, granularity]);

    // Load more handler
    const handleLoadMore = useCallback(async () => {
        if (!hasMore || loadingMore || nextCursor == null) return;
        
        setLoadingMore(true);
        try {
            const result = await fetchDrilldownData(effectiveFilters, drilldownField, drilldownValue, nextCursor, 1000, granularity);
            setRows(prev => [...prev, ...result.rows]);
            setHasMore(result.hasMore);
            setNextCursor(result.nextCursor);
        } catch (err: unknown) {
            console.error('Load more error:', err);
        } finally {
            setLoadingMore(false);
        }
    }, [effectiveFilters, drilldownField, drilldownValue, hasMore, loadingMore, nextCursor, granularity]);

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
            header: 'Posted By',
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
    ], []);

    // Line-level columns (raw rows)
    const lineColumns = useMemo(() => [
        columnHelper.accessor('poster_id', {
            header: 'Posted By',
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
    ], []);

    const columns = granularity === 'header' ? headerColumns : lineColumns;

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

    // Export handlers
    const handleExportCSV = useCallback(() => {
        const dataToExport = table.getFilteredRowModel().rows.map(r => r.original);
        const csvColumns = granularity === 'header'
            ? [
                { key: 'poster_name', header: 'Posted By' },
                { key: 'poster_id', header: 'Poster ID' },
                { key: 'journal_entry_header_name', header: 'Header Name' },
                { key: 'gl_posted_date_utc', header: 'Posted Date' },
                { key: 'accounting_period_year_month', header: 'Period' },
                { key: 'region', header: 'Region' },
                { key: 'entry_type', header: 'Entry Type' },
                { key: 'account', header: 'Account' },
                { key: 'ledger_name', header: 'Ledger' },
                { key: 'company', header: 'Company' },
                { key: 'currency', header: 'Currency' },
                { key: 'debit_usd', header: 'Debit (USD)' },
                { key: 'credit_usd', header: 'Credit (USD)' },
                { key: 'net_usd', header: 'Net (USD)' },
                { key: 'line_count', header: 'Lines' },
            ]
            : [
                { key: 'poster_name', header: 'Posted By' },
                { key: 'poster_id', header: 'Poster ID' },
                { key: 'journal_entry_header_name', header: 'Header Name' },
                { key: 'gl_posted_date_utc', header: 'Posted Date' },
                { key: 'accounting_period_year_month', header: 'Period' },
                { key: 'region', header: 'Region' },
                { key: 'entry_type', header: 'Entry Type' },
                { key: 'account', header: 'Account' },
                { key: 'ledger_name', header: 'Ledger' },
                { key: 'company', header: 'Company' },
                { key: 'currency', header: 'Currency' },
                { key: 'debit_usd', header: 'Debit (USD)' },
                { key: 'credit_usd', header: 'Credit (USD)' },
                { key: 'net_usd', header: 'Net (USD)' },
                { key: 'description', header: 'Line Description' },
            ];
        exportToCSV(dataToExport, `mje-drilldown-${drilldownField || 'all'}-${new Date().toISOString().slice(0, 10)}`, csvColumns);
    }, [table, drilldownField, granularity]);

    const handleExportPDF = useCallback(async () => {
        if (!tableRef.current || exporting) return;
        setExporting(true);
        try {
            await exportToPDF(tableRef.current, `mje-drilldown-${drilldownField || 'all'}-${new Date().toISOString().slice(0, 10)}`, {
                title: `MJE Drilldown: ${drilldownField ? `${drilldownField} = ${drilldownValue}` : 'All Data'}`,
                orientation: 'landscape',
                format: 'a3',
            });
        } catch (err) {
            console.error('PDF export failed:', err);
        } finally {
            setExporting(false);
        }
    }, [drilldownField, drilldownValue, exporting]);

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
        if (initialFilters.department?.length) tags.push({ label: 'Department', value: initialFilters.department.join(', ') });
        if (initialFilters.hfmProduct?.length) tags.push({ label: 'Category Type', value: initialFilters.hfmProduct.join(', ') });
        if (initialFilters.year?.length) tags.push({ label: 'Year', value: initialFilters.year.join(', ') });
        if (initialFilters.ledgerType?.length) tags.push({ label: 'Ledger Type', value: initialFilters.ledgerType.join(', ') });
        if (initialFilters.dollarBucket) tags.push({ label: 'Dollar Bucket', value: initialFilters.dollarBucket });
        return tags;
    }, [initialFilters]);

    return (
        <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#f1f5f9', overflow: 'hidden' }}>
            {/* Header */}
            <div style={{ ...headerStyle, position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <button 
                        onClick={() => navigate('/reconciliation/mje')} 
                        style={{
                            background: 'rgba(255,255,255,0.15)', border: 'none', cursor: 'pointer', fontSize: 18,
                            padding: '6px 10px', borderRadius: 8, color: '#fff', transition: 'background 0.15s',
                        }}
                        title="Back to MJE Dashboard"
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'; }}
                    >←</button>
                    <div>
                        <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>MJE Drilldown</h1>
                        {activeInitialFilterTags.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                                {activeInitialFilterTags.slice(0, 3).map((tag, i) => (
                                    <span key={i} style={{
                                        background: 'rgba(255,255,255,0.15)',
                                        borderRadius: 12,
                                        padding: '2px 8px',
                                        fontSize: 10,
                                        color: '#fff',
                                    }}>
                                        {tag.label}: {tag.value}
                                    </span>
                                ))}
                                {activeInitialFilterTags.length > 3 && (
                                    <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)' }}>+{activeInitialFilterTags.length - 3} more</span>
                                )}
                            </div>
                        ) : (
                            <p style={{ margin: 0, fontSize: 11, opacity: 0.7 }}>All Journal Entries</p>
                        )}
                    </div>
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
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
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
                            onClick={() => setGranularity(g => g === 'header' ? 'line' : 'header')}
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

                    <button
                        onClick={handleExportCSV}
                        disabled={rows.length === 0}
                        style={{ ...btnStyle, padding: '8px 14px', fontSize: 12, opacity: rows.length === 0 ? 0.5 : 1 }}
                        onMouseEnter={e => { if (rows.length > 0) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'; }}
                    >
                        📥 CSV
                    </button>
                    <button
                        onClick={handleExportPDF}
                        disabled={rows.length === 0 || exporting}
                        style={{ ...btnStyle, padding: '8px 14px', fontSize: 12, opacity: (rows.length === 0 || exporting) ? 0.5 : 1 }}
                        onMouseEnter={e => { if (rows.length > 0 && !exporting) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'; }}
                    >
                        {exporting ? '⏳...' : '📄 PDF'}
                    </button>
                </div>
            </div>

            {/* Filter bar */}
            <div style={{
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

                {/* Poster ID */}
                <MultiSelect
                    label="Poster ID"
                    options={dataBasedOptions.posterIds}
                    selected={(localFilters.userId as string[]) ?? []}
                    onChange={v => updateArrayFilter('userId', v)}
                />

                {/* Financial Year */}
                <MultiSelect
                    label="Financial Year"
                    options={(filterOptions?.years ?? []).map(String)}
                    selected={(localFilters.year as string[]) ?? []}
                    onChange={handleYearChange}
                />

                {/* Period (scoped to selected years) */}
                <MultiSelect
                    label="Period"
                    options={availablePeriods.length > 0 ? availablePeriods : dataBasedOptions.periods}
                    selected={(localFilters.period as string[]) ?? []}
                    onChange={v => updateArrayFilter('period', v)}
                />

                {/* Region */}
                <MultiSelect
                    label="Region"
                    options={filterOptions?.regions ?? dataBasedOptions.regions}
                    selected={(localFilters.region as string[]) ?? []}
                    onChange={v => updateArrayFilter('region', v)}
                />

                {/* Entry Type */}
                <MultiSelect
                    label="Entry Type"
                    options={filterOptions?.entryTypes ?? dataBasedOptions.entryTypes}
                    selected={(localFilters.entryType as string[]) ?? []}
                    onChange={v => updateArrayFilter('entryType', v)}
                />

                {/* Account */}
                <MultiSelect
                    label="Account"
                    options={filterOptions?.accounts ?? dataBasedOptions.accounts}
                    selected={(localFilters.account as string[]) ?? []}
                    onChange={v => updateArrayFilter('account', v)}
                />

                {/* Ledger */}
                <MultiSelect
                    label="Ledger"
                    options={filterOptions?.ledgerNames ?? dataBasedOptions.ledgers}
                    selected={(localFilters.ledgerName as string[]) ?? []}
                    onChange={v => updateArrayFilter('ledgerName', v)}
                />

                {/* Currency */}
                <MultiSelect
                    label="Currency"
                    options={filterOptions?.currencies ?? dataBasedOptions.currencies}
                    selected={(localFilters.currency as string[]) ?? []}
                    onChange={v => updateArrayFilter('currency', v)}
                />

                {/* Clear filters */}
                <button onClick={() => setLocalFilters({})} style={{
                    padding: '7px 16px', borderRadius: 8, border: '1px solid #d1d5db', background: '#f8fafc',
                    cursor: 'pointer', fontSize: 12, color: '#64748b', fontWeight: 600, transition: 'all 0.15s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#e2e8f0'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = '#f8fafc'; }}
                >✕ Clear</button>
            </div>

            {/* Main content - scrollable */}
            <div style={{ flex: 1, overflow: 'auto', padding: '24px 32px' }}>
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
                                <strong style={{ color: '#1e293b' }}>{fmtNum(rows.length)}</strong> {granularity === 'header' ? 'headers' : 'rows'} loaded
                                {hasMore && <span> · More available</span>}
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
                        <div ref={tableRef} style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                <thead>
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

                        {/* Load More */}
                        {hasMore && (
                            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 20 }}>
                                <button
                                    onClick={handleLoadMore}
                                    disabled={loadingMore}
                                    style={{
                                        ...pageBtnStyle,
                                        opacity: loadingMore ? 0.6 : 1,
                                        background: loadingMore ? '#f3f4f6' : '#fff',
                                    }}
                                >
                                    {loadingMore ? 'Loading...' : `Load More (1000 ${granularity === 'header' ? 'headers' : 'rows'})`}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default MJEDrilldown;
