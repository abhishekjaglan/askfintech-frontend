/**
 * Cross-Attribute Matrix — sortable, filterable, paginated data table.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
    useReactTable, getCoreRowModel, getSortedRowModel,
    getFilteredRowModel, getPaginationRowModel,
    flexRender, createColumnHelper,
    type SortingState, type ColumnFiltersState,
} from '@tanstack/react-table';
import { fetchMatrix, type MJEFilters, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, fmtUSD, fmtNum, pageBtnStyle, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToPDF } from '../../utils/exportUtils';

type MatrixRow = Record<string, unknown>;

// Defined outside the component to keep a stable reference across renders
const matrixColumnHelper = createColumnHelper<MatrixRow>();

/** Convert array of objects to CSV and trigger browser download */
function exportToCSV(rows: MatrixRow[], filename: string) {
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const csvRows = [
        headers.join(','),
        ...rows.map(row =>
            headers.map(h => {
                const val = row[h] ?? '';
                // Escape values that contain commas, quotes, or newlines
                const str = String(val);
                return str.includes(',') || str.includes('"') || str.includes('\n')
                    ? `"${str.replace(/"/g, '""')}"`
                    : str;
            }).join(',')
        ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const MatrixTableCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<MatrixRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const tableRef = useRef<HTMLDivElement>(null);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchMatrix(filters, ['region', 'entryType', 'account', 'period'], 200, localGranularity)
            .then(d => { if (!cancelled) setData(d.data); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const handleRowClick = useCallback((row: MatrixRow) => {
        if (!onDrilldown) return;
        const additionalFilters: Record<string, string> = {};
        const region = typeof row.region === 'string' ? row.region : undefined;
        const entryType = typeof row.entry_type === 'string' ? row.entry_type : undefined;
        const account = typeof row.account === 'string' ? row.account : undefined;
        if (entryType) additionalFilters.entryType = entryType;
        if (account) additionalFilters.account = account;
        if (region) onDrilldown('region', region, additionalFilters);
    }, [onDrilldown]);

    const columns = useMemo(() => {
        if (!data.length) return [];
        return Object.keys(data[0]).map(key =>
            matrixColumnHelper.accessor(key, {
                header: key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
                cell: (info) => {
                    const raw = info.getValue();
                    // Period is an integer YYYYMM — display as-is without locale formatting
                    if (key === 'period') return raw != null ? String(raw) : '—';
                    const isNumericCol = key.includes('usd') || key.includes('debit') || key.includes('credit') || key === 'journal_count';
                    const num = isNumericCol ? Number(raw) : NaN;
                    if (!isNaN(num) && isNumericCol) {
                        if (key.includes('usd') || key.includes('debit') || key.includes('credit')) return fmtUSD(num);
                        return fmtNum(num);
                    }
                    if (typeof raw === 'number') return fmtNum(raw);
                    return raw != null ? String(raw) : '—';
                },
            })
        );
    }, [data]);

    const table = useReactTable({
        data, columns,
        state: { sorting, columnFilters },
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: { pagination: { pageSize: 15 } },
    });

    const handleExportPDF = async () => {
        if (tableRef.current) {
            await exportToPDF(tableRef.current, `mje-matrix-${new Date().toISOString().slice(0, 10)}`, {
                title: 'Cross-Attribute Matrix',
                orientation: 'landscape',
                format: 'a3',
            });
        }
    };

    return (
        <Section
            title="Cross-Attribute Matrix (Region × Entry Type × Account × Period)"
            full
            headerRight={data.length > 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <GranularityToggle value={localGranularity} onChange={setLocalGranularity} />
                    <CardExportMenu
                        onExportCSV={() => exportToCSV(data, `mje-matrix-${new Date().toISOString().slice(0, 10)}.csv`)}
                        onExportPDF={handleExportPDF}
                    />
                </div>
            ) : undefined}
        >
            {loading ? <Spinner /> : data.length > 0 ? (
                <div ref={tableRef}>
                    <div style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                            <thead>
                                {table.getHeaderGroups().map((hg) => (
                                    <tr key={hg.id}>
                                        {hg.headers.map((header) => (
                                            <th key={header.id} onClick={header.column.getToggleSortingHandler()}
                                                style={{
                                                    padding: '11px 14px', textAlign: 'left',
                                                    borderBottom: '2px solid #e2e8f0', cursor: 'pointer',
                                                    background: '#f8fafc', fontWeight: 700, color: '#334155',
                                                    whiteSpace: 'nowrap', userSelect: 'none', fontSize: 12,
                                                }}>
                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                {{ asc: ' ↑', desc: ' ↓' }[header.column.getIsSorted() as string] ?? ''}
                                            </th>
                                        ))}
                                    </tr>
                                ))}
                            </thead>
                            <tbody>
                                {table.getRowModel().rows.map((row, idx) => (
                                    <tr key={row.id}
                                    onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.background = '#f0f4ff'; }}
                                    onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.background = idx % 2 === 0 ? '#ffffff' : '#fafbfc'; }}
                                    onClick={() => handleRowClick(row.original)}
                                    style={{
                                        borderBottom: '1px solid #f1f5f9',
                                        background: idx % 2 === 0 ? '#ffffff' : '#fafbfc',
                                        transition: 'background 0.1s',
                                        cursor: onDrilldown ? 'pointer' : 'default',
                                    }}
                                    >
                                        {row.getVisibleCells().map((cell) => (
                                            <td key={cell.id} style={{ padding: '9px 14px', whiteSpace: 'nowrap', color: '#475569', fontSize: 12 }}>
                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} ({data.length} rows)
                        </span>
                        <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} style={pageBtnStyle}>← Prev</button>
                            <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} style={pageBtnStyle}>Next →</button>
                        </div>
                    </div>
                </div>
            ) : <NoData />}
        </Section>
    );
};

export default MatrixTableCard;
