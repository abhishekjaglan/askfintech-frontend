/**
 * ATR Drilldown Detail Page
 *
 * Mirrors the live dashboard filter panel pattern:
 * - Same Source Toggle (All/Atleos/CATM)
 * - Same collapsible filter panel with green chips
 * - ATR2/ATR4 toggle in header for table view mode
 * - ATR4 fixed context filters (Type + Reconciling Type exclusion) are:
 *   * Pre-selected and locked in the filter dropdowns
 *   * Applied to all backend API calls
 *   * Shown as green chips
 * - Column header filter dropdowns for quick inline filtering
 * - Dollar Bracket column included
 * - Export Page + Export All
 */

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
} from '@tanstack/react-table';
import type { SortingState, ColumnDef } from '@tanstack/react-table';
import { SourceToggle, MultiSelect } from './shared';
import { formatNumber, formatCurrency, formatPeriod } from './atrUtils';
import {
  fetchDrilldownATR2,
  fetchDrilldownATR4,
  fetchFilterOptions,
} from '../../services/atrAnalyticsApi';
import type {
  ATRFilters,
  ATRFilterOptions,
  DrilldownResult,
} from '../../services/atrAnalyticsApi';
import { useATRFilterStore } from '../../stores/atrFilterStore';
import { exportToCSV } from '../../utils/exportUtils';

// =============================================================================
// CONSTANTS
// =============================================================================

const AGING_BRACKETS = ['0-30', '31-60', '61-90', '91-180', '180+'];
const DOLLAR_BRACKETS = ['$<10K', '$10K-100K', '$>100K'];
const DOLLAR_BRACKET_LABELS: Record<string, string> = {
  '$<10K': '<10K USD',
  '$10K-100K': '10K-100K USD',
  '$>100K': '>100K USD',
};

// ATR4 Key Callouts fixed scope filters applied in ATR4 view
const ATR4_FIXED_ITEM_TYPES = ['Adjustment to Source System', 'Adjustment to Subsystem'];
const ATR4_EXCLUDED_RECONCILING_TYPES = ['Timing Variance'];

function formatDollarBracketLabel(bucket: string | null | undefined): string {
  if (!bucket) return '-';
  return DOLLAR_BRACKET_LABELS[bucket] ?? bucket;
}

function formatLocalAmount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

// =============================================================================
// COLUMN FILTER DROPDOWN
// =============================================================================

interface ColumnFilterProps {
  options: string[];
  selected: string[];
  onChange: (values: string[]) => void;
  optionStates?: Record<string, { fixedIncluded?: boolean; fixedExcluded?: boolean }>;
}

const ColumnFilterDropdown: React.FC<ColumnFilterProps> = ({
  options,
  selected,
  onChange,
  optionStates = {},
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filteredOptions = useMemo(() => {
    if (!search) return options;
    const s = search.toLowerCase();
    return options.filter((o) => o.toLowerCase().includes(s));
  }, [options, search]);

  const hasFixedScope = useMemo(
    () => Object.values(optionStates).some((state) => state.fixedIncluded || state.fixedExcluded),
    [optionStates]
  );
  const hasFilter = selected.length > 0 || hasFixedScope;

  return (
    <div ref={ref} className="relative inline-block">
      <button
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
        className={`ml-1 p-0.5 rounded transition-colors ${
          hasFilter ? 'text-teal-600 bg-teal-50' : 'text-gray-400 hover:text-gray-600'
        }`}
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-52 bg-white rounded-lg shadow-lg border border-gray-200 z-50 overflow-hidden">
          <div className="p-2 border-b">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full text-xs border border-gray-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-teal-400"
              autoFocus
            />
          </div>
          <div className="max-h-48 overflow-y-auto p-1">
            {filteredOptions.length === 0 ? (
              <div className="text-xs text-gray-400 p-2 text-center">No options</div>
            ) : (
              filteredOptions.map((opt) => {
                const state = optionStates[opt];
                const isFixedIncluded = Boolean(state?.fixedIncluded);
                const isFixedExcluded = Boolean(state?.fixedExcluded);
                const isLocked = isFixedIncluded || isFixedExcluded;
                const isSelected = isFixedIncluded || (!isFixedExcluded && selected.includes(opt));
                return (
                  <label
                    key={opt}
                    className={`flex items-center gap-2 px-2 py-1 text-xs rounded cursor-pointer ${
                      isFixedIncluded
                        ? 'bg-teal-50'
                        : isFixedExcluded
                          ? 'bg-rose-50'
                          : 'hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={isLocked}
                      onChange={() => {
                        if (isLocked) return;
                        if (isSelected) {
                          onChange(selected.filter((s) => s !== opt));
                        } else {
                          onChange([...selected, opt]);
                        }
                      }}
                      className="rounded border-gray-300 text-teal-600 focus:ring-teal-500 w-3.5 h-3.5 disabled:opacity-60"
                    />
                    <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                      <span className={`truncate ${isLocked ? 'font-medium' : ''} ${isFixedExcluded ? 'text-rose-700' : 'text-gray-700'}`}>
                        {opt}
                      </span>
                      {isFixedIncluded && (
                        <span className="text-[10px] text-teal-700 whitespace-nowrap">Fixed include</span>
                      )}
                      {isFixedExcluded && (
                        <span className="text-[10px] text-rose-700 whitespace-nowrap">Fixed exclude</span>
                      )}
                    </div>
                  </label>
                );
              })
            )}
          </div>
          {selected.length > 0 && (
            <div className="border-t p-1.5 flex justify-end">
              <button onClick={() => onChange([])} className="text-[10px] text-red-500 hover:text-red-700 font-medium">
                Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const ATRDrilldown: React.FC = () => {
  const navigate = useNavigate();
  const [tableSource, setTableSource] = useState<'ATR2' | 'ATR4'>('ATR4');
  const { filters, setFilters } = useATRFilterStore();
  const [data, setData] = useState<DrilldownResult<Record<string, unknown>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [filterOptions, setFilterOptions] = useState<ATRFilterOptions | null>(null);
  const [exportingAll, setExportingAll] = useState(false);
  const [filterPanelExpanded, setFilterPanelExpanded] = useState(false);

  // Column-level filters (additional to main filter panel)
  const [columnFilters, setColumnFilters] = useState<Record<string, string[]>>({});

  // Load filter options on mount
  useEffect(() => {
    fetchFilterOptions().then(setFilterOptions).catch(() => {});
  }, []);

  // Build effective filters for API calls
  const effectiveFilters = useMemo((): ATRFilters => {
    const merged = { ...filters };

    // For ATR4: always inject the fixed Key Callouts scope filters
    if (tableSource === 'ATR4') {
      merged.itemType = ATR4_FIXED_ITEM_TYPES;
      merged.excludeReconcilingItemType = ATR4_EXCLUDED_RECONCILING_TYPES;
    }

    // Apply column-level filters into the merged filters
    const colMapping: Record<string, { key: keyof ATRFilters; single?: boolean }> = {
      'status_detailed': { key: 'statusDetailed' },
      'status': { key: 'status' },
      'type': { key: 'itemType' },
      'reconciling_item_type': { key: 'reconcilingItemType' },
      'aging_bucket': { key: 'agingBracket' },
      'dollar_bracket': { key: 'valueThreshold', single: true },
      'region': { key: 'region' },
      'atleos_region': { key: 'region' },
      'ledger': { key: 'ledger' },
      'department': { key: 'department' },
      'preparer': { key: 'preparer' },
    };

    for (const [colKey, values] of Object.entries(columnFilters)) {
      if (!values.length) continue;
      const mapping = colMapping[colKey];
      if (mapping) {
        if (mapping.single) {
          (merged as Record<string, unknown>)[mapping.key] = values[0];
        } else {
          // ATR4 Type remains fixed by scope filters; column dropdown is informational only.
          if (tableSource === 'ATR4' && colKey === 'type') continue;
          (merged as Record<string, unknown>)[mapping.key] = values;
        }
      }
    }

    return merged;
  }, [filters, columnFilters, tableSource]);

  // Fetch data
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchFn = tableSource === 'ATR2' ? fetchDrilldownATR2 : fetchDrilldownATR4;
      const sortCol = sorting[0]?.id;
      const sortDir = sorting[0]?.desc ? 'desc' : 'asc';
      const result = await fetchFn(effectiveFilters, {
        limit: pageSize,
        offset: page * pageSize,
        sortBy: sortCol,
        sortDir,
      });
      setData(result);
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [tableSource, effectiveFilters, page, pageSize, sorting]);

  useEffect(() => { loadData(); }, [loadData]);

  // Reset page on filter/source change
  useEffect(() => { setPage(0); }, [effectiveFilters, tableSource]);

  // Handlers
  const handleFilterChange = useCallback((key: keyof ATRFilters, values: string[]) => {
    setFilters((prev: ATRFilters) => ({ ...prev, [key]: values.length > 0 ? values : undefined }));
  }, [setFilters]);

  const handleSingleFilterChange = useCallback((key: keyof ATRFilters, value: string | undefined) => {
    setFilters((prev: ATRFilters) => ({ ...prev, [key]: value || undefined }));
  }, [setFilters]);

  const handleSourceChange = useCallback((source: 'NCR' | 'CATM' | undefined) => {
    setFilters((prev: ATRFilters) => ({ ...prev, source }));
  }, [setFilters]);

  const handleTableSourceToggle = useCallback((newSource: 'ATR2' | 'ATR4') => {
    setTableSource(newSource);
    setColumnFilters({});
  }, []);

  const handleColumnFilterChange = useCallback((columnId: string, values: string[]) => {
    setColumnFilters((prev) => ({ ...prev, [columnId]: values }));
  }, []);

  const handleClearAll = useCallback(() => {
    setFilters({});
    setColumnFilters({});
  }, [setFilters]);

  // Active filter count for panel
  const activeFilterCount = useMemo(() => {
    let c = 0;
    if (filters.period?.length) c++;
    if (filters.source) c++;
    if (filters.region?.length) c++;
    if (filters.orgUnit?.length) c++;
    if (filters.status?.length) c++;
    if (filters.statusDetailed?.length) c++;
    if (filters.rejectionStatus) c++;
    if (filters.overdueStatus) c++;
    if (filters.valueThreshold) c++;
    if (filters.riskRating?.length) c++;
    if (filters.ledger?.length) c++;
    if (filters.department?.length) c++;
    if (filters.preparer?.length) c++;
    if (filters.accountType?.length) c++;
    // Count column filters
    for (const [key, v] of Object.entries(columnFilters)) {
      if (tableSource === 'ATR4' && key === 'type') continue;
      if (v.length > 0) c++;
    }
    return c;
  }, [filters, columnFilters, tableSource]);

  // Filter chips (matching live dashboard pattern)
  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onClear: () => void }> = [];
    const addMulti = (key: keyof ATRFilters, label: string, values: string[] | undefined, fmt?: (v: string) => string) => {
      if (!values?.length) return;
      const preview = values.length === 1 ? (fmt ? fmt(values[0]!) : values[0]!) : `${values.length} selected`;
      chips.push({ key: String(key), label: `${label}: ${preview}`, onClear: () => handleFilterChange(key, []) });
    };
    const addSingle = (key: keyof ATRFilters, label: string, value: string | undefined) => {
      if (!value) return;
      chips.push({ key: String(key), label: `${label}: ${value}`, onClear: () => handleSingleFilterChange(key, undefined) });
    };

    addMulti('period', 'Period', filters.period, (p) => formatPeriod(Number(p)));
    addMulti('region', 'Region', filters.region);
    addMulti('orgUnit', 'Org Unit', filters.orgUnit);
    addMulti('status', 'Status', filters.status);
    addMulti('statusDetailed', 'Status Detailed', filters.statusDetailed);
    addMulti('riskRating', 'Risk Rating', filters.riskRating);
    addMulti('ledger', 'Ledger', filters.ledger);
    addMulti('department', 'Department', filters.department);
    addMulti('preparer', 'Preparer', filters.preparer);
    addMulti('accountType', 'Account Type', filters.accountType);
    addSingle('valueThreshold', 'Value (USD)', filters.valueThreshold ? formatDollarBracketLabel(filters.valueThreshold) : undefined);
    addSingle('rejectionStatus', 'Rejection', filters.rejectionStatus);
    addSingle('overdueStatus', 'Overdue', filters.overdueStatus);
    if (filters.source) {
      chips.push({ key: 'source', label: `Source: ${filters.source === 'NCR' ? 'Atleos' : 'CATM'}`, onClear: () => handleSourceChange(undefined) });
    }

    // Column filter chips
    for (const [colKey, values] of Object.entries(columnFilters)) {
      if (tableSource === 'ATR4' && colKey === 'type') continue;
      if (!values.length) continue;
      const label = colKey.replace(/_/g, ' ');
      chips.push({
        key: `col_${colKey}`,
        label: `${label}: ${values.length === 1 ? values[0] : `${values.length} selected`}`,
        onClear: () => handleColumnFilterChange(colKey, []),
      });
    }

    return chips;
  }, [filters, columnFilters, handleFilterChange, handleSingleFilterChange, handleSourceChange, handleColumnFilterChange, tableSource]);

  // Export columns definition
  const exportColumns = useMemo(() => {
    return tableSource === 'ATR2'
      ? [
          { key: 'month', header: 'Period' },
          { key: 'region', header: 'Region' },
          { key: 'ledger', header: 'Org Unit' },
          { key: 'name', header: 'Account Name' },
          { key: 'account_id', header: 'Account #' },
          { key: 'status', header: 'Status' },
          { key: 'department', header: 'Department' },
          { key: 'preparer', header: 'Preparer' },
          { key: 'source_system_balance', header: 'Balance' },
          { key: 'rejections_count', header: 'Rec Items' },
        ]
      : [
          { key: 'month', header: 'Period' },
          { key: 'atleos_region', header: 'Region' },
          { key: 'catm_region', header: 'Org Unit' },
          { key: 'name', header: 'Account Name' },
          { key: 'account_id', header: 'Account #' },
          { key: 'status_detailed', header: 'Item Status' },
          { key: 'type', header: 'Type' },
          { key: 'reconciling_item_type', header: 'Reconciling Type' },
          { key: 'age', header: 'Days Open' },
          { key: 'amount', header: 'Item Amount (USD Basis)' },
          { key: 'short_description', header: 'Description' },
        ];
  }, [tableSource]);

  const handleExportPage = useCallback(() => {
    if (!data?.rows.length) return;
    exportToCSV(data.rows, `atr_${tableSource.toLowerCase()}_page_export`, exportColumns);
  }, [tableSource, data, exportColumns]);

  const handleExportAll = useCallback(async () => {
    setExportingAll(true);
    try {
      const fetchFn = tableSource === 'ATR2' ? fetchDrilldownATR2 : fetchDrilldownATR4;
      const sortCol = sorting[0]?.id;
      const sortDir = sorting[0]?.desc ? 'desc' : 'asc';
      const result = await fetchFn(effectiveFilters, { limit: 100000, offset: 0, sortBy: sortCol, sortDir });
      exportToCSV(result.rows, `atr_${tableSource.toLowerCase()}_full_export`, exportColumns);
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Export failed');
    } finally {
      setExportingAll(false);
    }
  }, [tableSource, effectiveFilters, sorting, exportColumns]);

  // Column filter options
  const getColumnOptions = useCallback((colId: string): string[] => {
    switch (colId) {
      case 'status_detailed': return filterOptions?.statusesDetailed || [];
      case 'status': return filterOptions?.statuses || [];
      case 'type':
        return tableSource === 'ATR4'
          ? Array.from(new Set([...(filterOptions?.itemTypes || []), ...ATR4_FIXED_ITEM_TYPES]))
          : (filterOptions?.itemTypes || []);
      case 'reconciling_item_type':
        return Array.from(new Set([...(filterOptions?.reconcilingItemTypes || []), ...ATR4_EXCLUDED_RECONCILING_TYPES]));
      case 'aging_bucket': return AGING_BRACKETS;
      case 'dollar_bracket': return DOLLAR_BRACKETS;
      case 'region':
      case 'atleos_region': return filterOptions?.regions || [];
      case 'ledger': return filterOptions?.ledgers || [];
      case 'department': return filterOptions?.departments || [];
      case 'preparer': return filterOptions?.preparers || [];
      default: return [];
    }
  }, [filterOptions, tableSource]);

  const getColumnOptionStates = useCallback((colId: string): Record<string, { fixedIncluded?: boolean; fixedExcluded?: boolean }> => {
    if (tableSource !== 'ATR4') return {};
    if (colId === 'type') {
      const states: Record<string, { fixedIncluded?: boolean; fixedExcluded?: boolean }> = {};
      const allTypeOptions = Array.from(new Set([...(filterOptions?.itemTypes || []), ...ATR4_FIXED_ITEM_TYPES]));
      for (const opt of allTypeOptions) {
        if (ATR4_FIXED_ITEM_TYPES.some((fixed) => fixed.toLowerCase() === opt.toLowerCase())) {
          states[opt] = { fixedIncluded: true };
        } else {
          states[opt] = { fixedExcluded: true };
        }
      }
      return states;
    }
    if (colId === 'reconciling_item_type') {
      const states: Record<string, { fixedIncluded?: boolean; fixedExcluded?: boolean }> = {};
      const allReconcilingTypes = Array.from(new Set([...(filterOptions?.reconcilingItemTypes || []), ...ATR4_EXCLUDED_RECONCILING_TYPES]));
      for (const opt of allReconcilingTypes) {
        if (ATR4_EXCLUDED_RECONCILING_TYPES.some((excluded) => excluded.toLowerCase() === opt.toLowerCase())) {
          states[opt] = { fixedExcluded: true };
        }
      }
      return states;
    }
    return {};
  }, [filterOptions, tableSource]);

  // Which columns have filters
  const filterableColumns = useMemo<Set<string>>(() => {
    if (tableSource === 'ATR4') {
      return new Set(['status_detailed', 'type', 'reconciling_item_type', 'aging_bucket', 'dollar_bracket']);
    } else {
      return new Set(['status', 'region', 'ledger', 'department', 'preparer']);
    }
  }, [tableSource]);

  const getColumnSelected = useCallback((colId: string): string[] => {
    if (colId === 'type' && tableSource === 'ATR4') return [];
    return columnFilters[colId] || [];
  }, [columnFilters, tableSource]);

  // Table columns
  const columns = useMemo<ColumnDef<Record<string, unknown>>[]>(() => {
    if (tableSource === 'ATR2') {
      return [
        { id: 'period', header: 'Period', accessorFn: (row) => `${row.month || ''} ${row.year || ''}`.trim() },
        { accessorKey: 'region', header: 'Region' },
        { accessorKey: 'ledger', header: 'Org Unit' },
        { accessorKey: 'name', header: 'Account Name' },
        { accessorKey: 'account_id', header: 'Account #' },
        { accessorKey: 'status', header: 'Status' },
        { accessorKey: 'department', header: 'Department' },
        { accessorKey: 'preparer', header: 'Preparer' },
        { accessorKey: 'source_system_balance', header: 'Balance', cell: (info) => formatCurrency(info.getValue() as number) },
        { accessorKey: 'rejections_count', header: 'Rec Items', cell: (info) => { const v = info.getValue() as number | null; return v != null ? formatNumber(v) : '-'; } },
      ];
    } else {
      return [
        { id: 'period', header: 'Period', accessorFn: (row) => `${row.month || ''} ${row.year || ''}`.trim() },
        { accessorKey: 'atleos_region', header: 'Region' },
        { accessorKey: 'catm_region', header: 'Org Unit' },
        { accessorKey: 'name', header: 'Account Name' },
        { accessorKey: 'account_id', header: 'Account #' },
        { accessorKey: 'status_detailed', header: 'Item Status' },
        { accessorKey: 'type', header: 'Type' },
        { accessorKey: 'reconciling_item_type', header: 'Reconciling Type' },
        {
          id: 'aging_bucket', header: 'Aging Bucket',
          accessorFn: (row) => {
            const age = row.age as number | null;
            if (age == null) return '-';
            if (age <= 30) return '0-30';
            if (age <= 60) return '31-60';
            if (age <= 90) return '61-90';
            if (age <= 180) return '91-180';
            return '180+';
          }
        },
        {
          id: 'dollar_bracket', header: 'USD Bracket',
          accessorFn: (row) => {
            const backendBucket = row.dollar_bracket as string | undefined;
            if (backendBucket && DOLLAR_BRACKETS.includes(backendBucket)) return backendBucket;
            const amt = Math.abs((row.amount as number) || 0);
            if (amt < 10000) return '$<10K';
            if (amt < 100000) return '$10K-100K';
            return '$>100K';
          },
          cell: (info) => formatDollarBracketLabel(info.getValue() as string | undefined),
        },
        { accessorKey: 'amount', header: 'Item Amount (USD Basis)', cell: (info) => formatLocalAmount(info.getValue() as number | null) },
        { accessorKey: 'age', header: 'Days Open', cell: (info) => { const v = info.getValue() as number | null; return v != null ? formatNumber(v) : '-'; } },
        { accessorKey: 'short_description', header: 'Description' },
      ];
    }
  }, [tableSource]);

  const table = useReactTable({
    data: data?.rows || [],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    manualSorting: true,
    pageCount: data ? Math.ceil(data.total / pageSize) : 0,
  });

  const totalPages = data ? Math.ceil(data.total / pageSize) : 0;

  return (
    <div className="min-h-screen bg-gray-50 overflow-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-700 shadow sticky top-0 z-50">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between relative">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/reconciliation/atr')}
                className="text-white/70 hover:text-white p-2 rounded-md hover:bg-white/10 transition-colors"
                title="Back to ARCS Post Close KPIs"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <div>
                <h1 className="text-lg font-bold text-white">ARCS Post Close KPIs</h1>
                <p className="text-xs text-white/60">{data ? `${formatNumber(data.total)} records` : 'Loading...'}</p>
              </div>
            </div>
            <h2
              className="absolute left-1/2 transform -translate-x-1/2 text-xl font-medium text-white cursor-pointer hover:text-gray-200 transition-colors"
              onClick={() => navigate('/')}
            >
              AskFinanceTech
            </h2>
            <SourceToggle source={tableSource} onChange={handleTableSourceToggle} />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-4">

        {/* Filter Panel - same pattern as live dashboard */}
        <div className="sticky top-16 z-30 rounded-xl border border-gray-200/70 bg-white/95 backdrop-blur-sm shadow-sm mb-4 overflow-visible">
          <div className="flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-slate-50/80 to-white border-b border-gray-100/80">
            <button
              type="button"
              aria-expanded={filterPanelExpanded}
              aria-controls="atr-drilldown-filters-panel"
              onClick={() => setFilterPanelExpanded(!filterPanelExpanded)}
              className="flex-1 flex items-center gap-2 text-left group"
            >
              <svg
                className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${filterPanelExpanded ? 'rotate-90' : ''}`}
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              <div className="flex items-center gap-2">
                <h3 className="text-[13px] font-semibold text-gray-700">Filters</h3>
                {activeFilterCount > 0 && (
                  <span className="bg-teal-50 text-teal-700 text-[11px] font-medium px-2 py-0.5 rounded-full border border-teal-200">
                    {activeFilterCount}
                  </span>
                )}
              </div>
              <span className="ml-auto text-[11px] text-gray-500 group-hover:text-gray-700">
                {filterPanelExpanded ? 'Hide' : 'Show'}
              </span>
            </button>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-[11px] px-2 py-0.5 rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                Reset all
              </button>
            )}
          </div>

          {filterPanelExpanded && (
            <div id="atr-drilldown-filters-panel" className="px-2.5 py-2 space-y-2">
              <div className="rounded-lg border border-gray-200 bg-slate-50/70 px-2.5 py-1.5">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">Source</span>
                  <div className="inline-flex rounded-lg bg-gray-100/80 p-0.5">
                    <button
                      onClick={() => handleSourceChange(undefined)}
                      className={`px-2.5 py-0.5 text-[11px] font-medium rounded-md transition-all duration-150 ${
                        !filters.source ? 'bg-white text-teal-700 shadow-sm ring-1 ring-gray-200' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >All</button>
                    <button
                      onClick={() => handleSourceChange('NCR')}
                      className={`px-2.5 py-0.5 text-[11px] font-medium rounded-md transition-all duration-150 ${
                        filters.source === 'NCR' ? 'bg-teal-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >Atleos</button>
                    <button
                      onClick={() => handleSourceChange('CATM')}
                      className={`px-2.5 py-0.5 text-[11px] font-medium rounded-md transition-all duration-150 ${
                        filters.source === 'CATM' ? 'bg-amber-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >CATM</button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-8 gap-1.5">
                <MultiSelect
                  label="Period"
                  options={(filterOptions?.periods || []).map((p) => String(p))}
                  selected={filters.period || []}
                  onChange={(v) => handleFilterChange('period', v)}
                  placeholder="All periods"
                  formatOption={(p) => formatPeriod(Number(p))}
                />
                <MultiSelect
                  label="Region"
                  options={filterOptions?.regions || []}
                  selected={filters.region || []}
                  onChange={(v) => handleFilterChange('region', v)}
                  placeholder="All regions"
                />
                <MultiSelect
                  label="Org Unit"
                  options={filterOptions?.orgUnits || []}
                  selected={filters.orgUnit || []}
                  onChange={(v) => handleFilterChange('orgUnit', v)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Status"
                  options={filterOptions?.statuses || []}
                  selected={filters.status || []}
                  onChange={(v) => handleFilterChange('status', v)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Status Detailed"
                  options={filterOptions?.statusesDetailed || []}
                  selected={filters.statusDetailed || []}
                  onChange={(v) => handleFilterChange('statusDetailed', v)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Risk Rating (ATR4)"
                  options={filterOptions?.riskRatings || []}
                  selected={filters.riskRating || []}
                  onChange={(v) => handleFilterChange('riskRating', v)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Value Threshold"
                  options={DOLLAR_BRACKETS}
                  selected={filters.valueThreshold ? [filters.valueThreshold] : []}
                  onChange={(v) => handleSingleFilterChange('valueThreshold', v[0] || undefined)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Rejection Status"
                  options={['Rejected', 'Not Rejected']}
                  selected={filters.rejectionStatus ? [filters.rejectionStatus] : []}
                  onChange={(v) => handleSingleFilterChange('rejectionStatus', v[0] || undefined)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Overdue Status"
                  options={['Overdue', 'On Time']}
                  selected={filters.overdueStatus ? [filters.overdueStatus] : []}
                  onChange={(v) => handleSingleFilterChange('overdueStatus', v[0] || undefined)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Ledger"
                  options={filterOptions?.ledgers || []}
                  selected={filters.ledger || []}
                  onChange={(v) => handleFilterChange('ledger', v)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Department"
                  options={filterOptions?.departments || []}
                  selected={filters.department || []}
                  onChange={(v) => handleFilterChange('department', v)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Preparer"
                  options={filterOptions?.preparers || []}
                  selected={filters.preparer || []}
                  onChange={(v) => handleFilterChange('preparer', v)}
                  placeholder="All"
                />
                <MultiSelect
                  label="Account Type"
                  options={filterOptions?.accountTypes || []}
                  selected={filters.accountType || []}
                  onChange={(v) => handleFilterChange('accountType', v)}
                  placeholder="All"
                />
              </div>

              <div className="pt-1.5 border-t border-gray-100">
                {(activeFilterChips.length > 0 || tableSource === 'ATR4') && (
                  <div className="text-[11px] text-gray-500 mb-1">Active filters (click to clear)</div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {activeFilterChips.map((chip) => (
                    <button
                      type="button"
                      key={chip.key}
                      onClick={chip.onClear}
                      className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors"
                    >
                      {chip.label}
                      <span className="text-teal-500">×</span>
                    </button>
                  ))}
                  {tableSource === 'ATR4' && (
                    <>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700">
                        Locked: Type Adj to Source/Subsystem
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700">
                        Locked: Excl. Timing Variance
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {!filterPanelExpanded && (activeFilterChips.length > 0 || tableSource === 'ATR4') && (
            <div className="px-3.5 pb-2">
              <div className="flex flex-wrap gap-1.5">
                {activeFilterChips.slice(0, 3).map((chip) => (
                  <button
                    type="button"
                    key={chip.key}
                    onClick={chip.onClear}
                    className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors"
                  >
                    {chip.label}
                    <span className="text-teal-500">×</span>
                  </button>
                ))}
                {activeFilterChips.length > 3 && (
                  <span className="inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-gray-200 bg-gray-50 text-gray-500">
                    +{activeFilterChips.length - 3} more
                  </span>
                )}
                {tableSource === 'ATR4' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700">
                    Locked ATR4 scope enabled
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm">{error}</div>
        )}

        {/* Table Card */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-4 py-2 border-b bg-gray-50/80">
            <div className="flex flex-col">
              <span className="text-xs text-gray-500">
                {data ? `Showing ${Math.min(pageSize, data.rows.length)} of ${formatNumber(data.total)} records` : ''}
              </span>
              {tableSource === 'ATR4' && (
                <span className="text-[10px] text-gray-400">
                  Item Amount and USD Bracket share the same basis (NCR: amount_reporting, CATM: amount_functional × period FX to USD).
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportPage}
                disabled={!data?.rows.length}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-teal-600 text-teal-700 hover:bg-teal-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export Page
              </button>
              <button
                onClick={handleExportAll}
                disabled={exportingAll || !data?.total}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {exportingAll ? 'Exporting...' : `Export All (${data ? formatNumber(data.total) : 0})`}
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const colId = header.column.id;
                      const isFilterable = filterableColumns.has(colId);
                      return (
                        <th key={header.id} className="px-3 py-2.5 text-left text-[11px] font-semibold text-gray-600 uppercase tracking-wider select-none">
                          <div className="flex items-center gap-0.5">
                            <span
                              className="cursor-pointer hover:text-gray-900 transition-colors"
                              onClick={header.column.getToggleSortingHandler()}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {{ asc: ' (asc)', desc: ' (desc)' }[header.column.getIsSorted() as string] ?? ''}
                            </span>
                            {isFilterable && (
                              <ColumnFilterDropdown
                                options={getColumnOptions(colId)}
                                selected={getColumnSelected(colId)}
                                onChange={(v) => handleColumnFilterChange(colId, v)}
                                optionStates={getColumnOptionStates(colId)}
                              />
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-10 text-center text-gray-400">
                      <svg className="animate-spin h-5 w-5 mx-auto mb-2 text-teal-500" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Loading data...
                    </td>
                  </tr>
                ) : table.getRowModel().rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-10 text-center text-gray-400">No data available</td>
                  </tr>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50/70 transition-colors">
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-3 py-2 whitespace-nowrap text-sm text-gray-800">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="bg-gray-50/80 px-4 py-2.5 border-t flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-600">Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
                className="border border-gray-300 rounded px-2 py-1 text-xs bg-white"
              >
                {[25, 50, 100, 200].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-600">Page {page + 1} of {totalPages || 1}</span>
              <div className="flex gap-0.5">
                <button
                  onClick={() => setPage(0)}
                  disabled={page === 0}
                  className="px-2 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-100"
                >
                  First
                </button>
                <button
                  onClick={() => setPage(Math.max(0, page - 1))}
                  disabled={page === 0}
                  className="px-2 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-100"
                >
                  Prev
                </button>
                <button
                  onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                  disabled={page >= totalPages - 1}
                  className="px-2 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-100"
                >
                  Next
                </button>
                <button
                  onClick={() => setPage(totalPages - 1)}
                  disabled={page >= totalPages - 1}
                  className="px-2 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-100"
                >
                  Last
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ATRDrilldown;
