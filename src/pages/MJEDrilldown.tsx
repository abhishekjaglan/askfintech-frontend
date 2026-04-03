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
} from '../services/mjeAnalyticsApi';
import { exportToCSV, exportToPDF } from '../utils/exportUtils';
import { useMJEFilterStore } from '../stores/mjeFilterStore';

// -------------------------------------------------------------------
// Styling constants
// -------------------------------------------------------------------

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
    const dollarBucketColumn = params.get('dollarBucketColumn');
    if (dollarBucketColumn === 'net' || dollarBucketColumn === 'debit' || dollarBucketColumn === 'credit' || dollarBucketColumn === 'smart') {
        filters.dollarBucketColumn = dollarBucketColumn;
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
    
    // --- Zustand store (shared with main dashboard) ---
    const granularity = useMJEFilterStore(s => s.granularity);
    const setGranularity = useMJEFilterStore(s => s.setGranularity);
    const dataRange = useMJEFilterStore(s => s.dataRange);
    const setDataRange = useMJEFilterStore(s => s.setDataRange);
    const reversalMode = useMJEFilterStore(s => s.reversalMode);
    const setReversalMode = useMJEFilterStore(s => s.setReversalMode);
    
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
    const [filtersExpanded, setFiltersExpanded] = useState(true);
    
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
        return base;
    }, [initialFilters, localFilters, reversalMode]);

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
        if (initialFilters.dollarBucket) {
            // Show which column was used for bucketing (if specified)
            const colLabel = initialFilters.dollarBucketColumn && initialFilters.dollarBucketColumn !== 'net'
                ? ` (${initialFilters.dollarBucketColumn.charAt(0).toUpperCase() + initialFilters.dollarBucketColumn.slice(1)})`
                : '';
            tags.push({ label: `Dollar Bucket${colLabel}`, value: initialFilters.dollarBucket });
        }
        return tags;
    }, [initialFilters]);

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
                                title="Back to MJE Dashboard"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-lg font-bold text-white">MJE Drilldown</h1>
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
                        <div className="flex items-center gap-3">
                            <button
                                onClick={handleExportCSV}
                                disabled={rows.length === 0}
                                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors disabled:opacity-50"
                            >
                                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                CSV
                            </button>
                            <button
                                onClick={handleExportPDF}
                                disabled={rows.length === 0 || exporting}
                                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors disabled:opacity-50 disabled:cursor-wait"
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
                                    <MultiSelect
                                        label="Poster ID"
                                        options={dataBasedOptions.posterIds}
                                        selected={(localFilters.userId as string[]) ?? []}
                                        onChange={v => updateArrayFilter('userId', v)}
                                    />
                                    <MultiSelect
                                        label="Accounting Period"
                                        options={availablePeriods.length > 0 ? availablePeriods : dataBasedOptions.periods}
                                        selected={(localFilters.period as string[]) ?? []}
                                        onChange={v => updateArrayFilter('period', v)}
                                    />
                                    <MultiSelect
                                        label="Financial Year"
                                        options={(filterOptions?.years ?? []).map(String)}
                                        selected={(localFilters.year as string[]) ?? []}
                                        onChange={handleYearChange}
                                    />
                                    <MultiSelect
                                        label="Region"
                                        options={filterOptions?.regions ?? dataBasedOptions.regions}
                                        selected={(localFilters.region as string[]) ?? []}
                                        onChange={v => updateArrayFilter('region', v)}
                                    />
                                    <MultiSelect
                                        label="Account Type"
                                        options={filterOptions?.entryTypes ?? dataBasedOptions.entryTypes}
                                        selected={(localFilters.entryType as string[]) ?? []}
                                        onChange={v => updateArrayFilter('entryType', v)}
                                    />
                                    <MultiSelect
                                        label="Currency"
                                        options={filterOptions?.currencies ?? dataBasedOptions.currencies}
                                        selected={(localFilters.currency as string[]) ?? []}
                                        onChange={v => updateArrayFilter('currency', v)}
                                    />
                                    <MultiSelect
                                        label="Category Type"
                                        options={filterOptions?.hfmProducts ?? []}
                                        selected={(localFilters.hfmProduct as string[]) ?? []}
                                        onChange={v => updateArrayFilter('hfmProduct', v)}
                                    />
                                    <MultiSelect
                                        label="Ledger Type"
                                        options={filterOptions?.ledgerTypes ?? []}
                                        selected={(localFilters.ledgerType as string[]) ?? []}
                                        onChange={handleLedgerTypeChange}
                                    />
                                    <MultiSelect
                                        label="Ledger Name"
                                        options={availableLedgerNames.length > 0 ? availableLedgerNames : dataBasedOptions.ledgers}
                                        selected={(localFilters.ledgerName as string[]) ?? []}
                                        onChange={v => updateArrayFilter('ledgerName', v)}
                                    />
                                    <MultiSelect
                                        label="Department"
                                        options={filterOptions?.departments ?? []}
                                        selected={(localFilters.department as string[]) ?? []}
                                        onChange={v => updateArrayFilter('department', v)}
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
