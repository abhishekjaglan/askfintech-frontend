/**
 * ATR Drilldown Page
 * Detailed data exploration with ATR2/ATR4 toggle and filterable table
 */

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
} from '@tanstack/react-table';
import type { SortingState, ColumnDef } from '@tanstack/react-table';
import { SourceToggle } from './shared';
import { formatNumber, formatCurrency } from './atrUtils';
import ATRFilterPanel from './ATRFilterPanel';
import {
  fetchDrilldownATR2,
  fetchDrilldownATR4,
} from '../../services/atrAnalyticsApi';
import type {
  ATRFilters,
  DrilldownResult,
} from '../../services/atrAnalyticsApi';
import { useATRFilterStore } from '../../stores/atrFilterStore';

const ATRDrilldown: React.FC = () => {
  const navigate = useNavigate();
  const [source, setSource] = useState<'ATR2' | 'ATR4'>('ATR2');
  const { filters, setFilters } = useATRFilterStore();
  const [data, setData] = useState<DrilldownResult<Record<string, unknown>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [sorting, setSorting] = useState<SortingState>([]);

  // Fetch data when filters, source, or pagination changes
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchFn = source === 'ATR2' ? fetchDrilldownATR2 : fetchDrilldownATR4;
      const sortCol = sorting[0]?.id;
      const sortDir = sorting[0]?.desc ? 'desc' : 'asc';
      
      const result = await fetchFn(filters, {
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
  }, [source, filters, page, pageSize, sorting]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset page when filters or source changes
  useEffect(() => {
    setPage(0);
  }, [filters, source]);

  const handleFiltersChange = useCallback((newFilters: ATRFilters) => {
    setFilters(newFilters);
  }, []);

  // Define columns based on source
  const columns = useMemo<ColumnDef<Record<string, unknown>>[]>(() => {
    if (source === 'ATR2') {
      return [
        { 
          id: 'period',
          header: 'Period', 
          accessorFn: (row) => `${row.month || ''} ${row.year || ''}`,
        },
        { accessorKey: 'region', header: 'Region' },
        { accessorKey: 'ledger', header: 'Org Unit' },
        { accessorKey: 'name', header: 'Account Name' },
        { accessorKey: 'account_id', header: 'Account #' },
        { accessorKey: 'status', header: 'Status' },
        { accessorKey: 'preparer', header: 'Preparer' },
        { accessorKey: 'reviewer_1', header: 'Reviewer' },
        { accessorKey: 'rejection_status', header: 'Threshold' },
        { 
          accessorKey: 'source_system_balance', 
          header: 'Balance',
          cell: (info) => formatCurrency(info.getValue() as number) 
        },
        { 
          accessorKey: 'rejections_count', 
          header: 'Rec Item Balance',
          cell: (info) => {
            const val = info.getValue() as number | null;
            return val != null ? formatNumber(val) : '-';
          }
        },
      ];
    } else {
      // ATR4 columns
      return [
        { 
          id: 'period',
          header: 'Period', 
          accessorFn: (row) => `${row.month || ''} ${row.year || ''}`,
        },
        { accessorKey: 'atleos_region', header: 'Region' },
        { accessorKey: 'catm_region', header: 'Org Unit' },
        { accessorKey: 'name', header: 'Account Name' },
        { accessorKey: 'account_id', header: 'Account #' },
        { accessorKey: 'status_detailed', header: 'Item Status' },
        { accessorKey: 'reconciling_item_type', header: 'Item Type' },
        { 
          id: 'aging_bucket',
          header: 'Aging Bucket',
          accessorFn: (row) => {
            const age = row.age as number | null;
            if (age === null || age === undefined) return '-';
            if (age <= 30) return 'Current';
            if (age <= 60) return '1-30 Days';
            if (age <= 90) return '31-60 Days';
            if (age <= 180) return '61-90 Days';
            return '91+ Days';
          }
        },
        { 
          accessorKey: 'amount', 
          header: 'Item Amount',
          cell: (info) => formatCurrency(info.getValue() as number) 
        },
        { 
          accessorKey: 'age', 
          header: 'Days Open',
          cell: (info) => {
            const val = info.getValue() as number | null;
            return val != null ? formatNumber(val) : '-';
          }
        },
        { accessorKey: 'short_description', header: 'Rejection Reason' },
      ];
    }
  }, [source]);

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
    <div className="min-h-screen bg-gray-100 overflow-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-700 shadow sticky top-0 z-50">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between relative">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/reconciliation/atr')}
                className="text-white/70 hover:text-white p-2 rounded-md hover:bg-white/10 transition-colors"
                title="Back to ARCS Dashboard"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <div>
                <h1 className="text-lg font-bold text-white">
                  Reconciliation Details
                </h1>
                <p className="text-xs text-white/60">
                  {data ? `${formatNumber(data.total)} records` : 'Loading...'}
                </p>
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
            <SourceToggle source={source} onChange={setSource} />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Filters */}
        <ATRFilterPanel filters={filters} onChange={handleFiltersChange} />

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        onClick={header.column.getToggleSortingHandler()}
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none"
                      >
                        <div className="flex items-center gap-1">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {{
                            asc: ' ↑',
                            desc: ' ↓',
                          }[header.column.getIsSorted() as string] ?? null}
                        </div>
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-500">
                      <svg className="animate-spin h-6 w-6 mx-auto mb-2" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Loading data...
                    </td>
                  </tr>
                ) : table.getRowModel().rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-500">
                      No data available
                    </td>
                  </tr>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50">
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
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
          <div className="bg-gray-50 px-4 py-3 border-t flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-700">
                Rows per page:
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(0);
                }}
                className="border border-gray-300 rounded px-2 py-1 text-sm"
              >
                {[25, 50, 100, 200].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-700">
                Page {page + 1} of {totalPages || 1}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => setPage(0)}
                  disabled={page === 0}
                  className="px-2 py-1 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                >
                  {'<<'}
                </button>
                <button
                  onClick={() => setPage(Math.max(0, page - 1))}
                  disabled={page === 0}
                  className="px-2 py-1 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                >
                  {'<'}
                </button>
                <button
                  onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                  disabled={page >= totalPages - 1}
                  className="px-2 py-1 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                >
                  {'>'}
                </button>
                <button
                  onClick={() => setPage(totalPages - 1)}
                  disabled={page >= totalPages - 1}
                  className="px-2 py-1 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                >
                  {'>>'}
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
