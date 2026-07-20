/**
 * RevPro-GL Drilldown Page
 *
 * Displays raw revpro_gl_reconciliation rows with page-based (offset) pagination,
 * mirroring MJEDrilldown. Users arrive here either directly or by clicking chart
 * elements on RevProDashboard (region/status pre-filled via URL search params).
 */
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    useReactTable, getCoreRowModel, getSortedRowModel,
    flexRender, createColumnHelper,
    type SortingState,
} from '@tanstack/react-table';
import {
    fetchDrilldownData,
    fetchFilterOptions,
    type RevProFilters,
    type RevProDrilldownRow,
    type RevProFilterOptions,
} from '../services/revProAnalyticsApi';
import { exportToCSV } from '../utils/exportUtils';
import { useRevProFilterStore } from '../stores/revProFilterStore';
import { RevProFilterPanel } from '../components/revpro';
import { fmtUSD, fmtDate, REVPRO_ACCENT } from '../components/revpro/shared';

const PAGE_SIZE_OPTIONS = [50, 100, 500, 1000, 2000, 5000];
const MAX_LOAD_ALL_ROWS = 50000;

const pagerBtnStyle: React.CSSProperties = {
    padding: '6px 12px', borderRadius: 8, border: '1px solid #d1d5db',
    background: '#ffffff', fontSize: 13, cursor: 'pointer', color: '#374151', fontWeight: 600,
};

const columnHelper = createColumnHelper<RevProDrilldownRow>();

const columns = [
    columnHelper.accessor('rc_id', { header: 'RC ID', cell: (info) => info.getValue() }),
    columnHelper.accessor('period_name', { header: 'Period', cell: (info) => info.getValue() }),
    columnHelper.accessor('status', { header: 'Status', cell: (info) => info.getValue() ?? '—' }),
    columnHelper.accessor('region', { header: 'Region', cell: (info) => info.getValue() }),
    columnHelper.accessor('ledger_name', { header: 'Ledger', cell: (info) => info.getValue() ?? '—' }),
    columnHelper.accessor('company', { header: 'Company', cell: (info) => info.getValue() ?? '—' }),
    columnHelper.accessor('ledger_currency', { header: 'Currency', cell: (info) => info.getValue() ?? '—' }),
    columnHelper.accessor('revpro_accounted_dr', { header: 'RevPro DR', cell: (info) => fmtUSD(info.getValue() ?? 0) }),
    columnHelper.accessor('revpro_accounted_cr', { header: 'RevPro CR', cell: (info) => fmtUSD(info.getValue() ?? 0) }),
    columnHelper.accessor('gl_accounted_dr', { header: 'GL DR', cell: (info) => fmtUSD(info.getValue() ?? 0) }),
    columnHelper.accessor('gl_accounted_cr', { header: 'GL CR', cell: (info) => fmtUSD(info.getValue() ?? 0) }),
    columnHelper.accessor('balance_variance', { header: 'Variance', cell: (info) => fmtUSD(info.getValue() ?? 0) }),
    columnHelper.accessor('record_creation_date', { header: 'Created', cell: (info) => fmtDate(info.getValue()) }),
    columnHelper.accessor('reprocessed_date', { header: 'Reprocessed', cell: (info) => fmtDate(info.getValue()) }),
    columnHelper.accessor('reprocess_flag', { header: 'Reprocess Flag', cell: (info) => info.getValue() ?? '—' }),
    columnHelper.accessor('reprocess_cnt', { header: 'Reprocess Cnt', cell: (info) => info.getValue() ?? 0 }),
];

const RevProDrilldown: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [filterOptions, setFilterOptions] = useState<RevProFilterOptions | null>(null);
    const filters = useRevProFilterStore((s) => s.filters);
    const setFilters = useRevProFilterStore((s) => s.setFilters);
    const clearFilters = useRevProFilterStore((s) => s.clearFilters);

    const [rows, setRows] = useState<RevProDrilldownRow[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [pageSize, setPageSize] = useState(100);
    const [currentPage, setCurrentPage] = useState(0);
    const [sorting, setSorting] = useState<SortingState>([]);
    const [loadingAll, setLoadingAll] = useState(false);

    useEffect(() => {
        fetchFilterOptions().then(setFilterOptions).catch(console.warn);
    }, []);

    // Pre-fill filters from URL search params (e.g. clicking a chart element on the dashboard)
    useEffect(() => {
        const region = searchParams.get('region');
        const status = searchParams.get('status');
        if (!region && !status) return;
        setFilters((prev: RevProFilters) => ({
            ...prev,
            ...(region ? { region: [region] } : {}),
            ...(status ? { status: [status] } : {}),
        }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchDrilldownData(filters, currentPage * pageSize, pageSize)
            .then((result) => {
                if (cancelled) return;
                setRows(result.rows);
                setTotal(result.total);
            })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, currentPage, pageSize]);

    // Reset to first page whenever filters change
    useEffect(() => { setCurrentPage(0); }, [filters]);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    const table = useReactTable({
        data: rows,
        columns,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        state: { sorting },
        onSortingChange: setSorting,
    });

    const handleExportCSV = useCallback(() => {
        exportToCSV(rows, 'revpro_gl_drilldown', [
            { key: 'rc_id', header: 'RC ID' },
            { key: 'period_name', header: 'Period' },
            { key: 'status', header: 'Status' },
            { key: 'region', header: 'Region' },
            { key: 'ledger_name', header: 'Ledger' },
            { key: 'company', header: 'Company' },
            { key: 'ledger_currency', header: 'Currency' },
            { key: 'revpro_accounted_dr', header: 'RevPro DR' },
            { key: 'revpro_accounted_cr', header: 'RevPro CR' },
            { key: 'gl_accounted_dr', header: 'GL DR' },
            { key: 'gl_accounted_cr', header: 'GL CR' },
            { key: 'balance_variance', header: 'Variance' },
            { key: 'record_creation_date', header: 'Created' },
        ]);
    }, [rows]);

    const handleExportAll = useCallback(async () => {
        setLoadingAll(true);
        try {
            const result = await fetchDrilldownData(filters, 0, MAX_LOAD_ALL_ROWS);
            exportToCSV(result.rows, 'revpro_gl_drilldown_all', [
                { key: 'rc_id', header: 'RC ID' },
                { key: 'period_name', header: 'Period' },
                { key: 'status', header: 'Status' },
                { key: 'region', header: 'Region' },
                { key: 'ledger_name', header: 'Ledger' },
                { key: 'company', header: 'Company' },
                { key: 'ledger_currency', header: 'Currency' },
                { key: 'revpro_accounted_dr', header: 'RevPro DR' },
                { key: 'revpro_accounted_cr', header: 'RevPro CR' },
                { key: 'gl_accounted_dr', header: 'GL DR' },
                { key: 'gl_accounted_cr', header: 'GL CR' },
                { key: 'balance_variance', header: 'Variance' },
                { key: 'record_creation_date', header: 'Created' },
            ]);
        } catch (err) {
            console.warn(err);
        } finally {
            setLoadingAll(false);
        }
    }, [filters]);

    const showLoadAllWarning = total > MAX_LOAD_ALL_ROWS;

    return (
        <div style={{ minHeight: '100vh', background: '#f8fafc', overflowY: 'auto' }}>
            <div
                style={{
                    position: 'sticky', top: 0, zIndex: 40,
                    background: `linear-gradient(135deg, #064e3b 0%, #065f46 50%, ${REVPRO_ACCENT} 100%)`,
                    padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)', flexWrap: 'wrap', gap: 8,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <button
                        onClick={() => navigate('/reconciliation/revpro')}
                        style={{ background: 'rgba(255,255,255,0.15)', border: 'none', cursor: 'pointer', fontSize: 18, padding: '6px 10px', borderRadius: 8, color: '#fff' }}
                        title="Back to Dashboard"
                    >
                        ←
                    </button>
                    <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#fff', letterSpacing: -0.3 }}>
                        RevPro-GL Drilldown
                    </h1>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button onClick={handleExportCSV} style={{ ...pagerBtnStyle }} disabled={!rows.length}>
                        Export Page (CSV)
                    </button>
                    <button onClick={handleExportAll} style={{ ...pagerBtnStyle }} disabled={loadingAll}>
                        {loadingAll ? 'Exporting…' : 'Export All (CSV)'}
                        {showLoadAllWarning && ' ⚠️'}
                    </button>
                </div>
            </div>

            <RevProFilterPanel filters={filters} options={filterOptions} onChange={setFilters} onClear={clearFilters} />

            <div style={{ padding: 20 }}>
                <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e8eaed', overflow: 'hidden' }}>
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                            <thead>
                                {table.getHeaderGroups().map((hg) => (
                                    <tr key={hg.id} style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0' }}>
                                        {hg.headers.map((header) => (
                                            <th
                                                key={header.id}
                                                onClick={header.column.getToggleSortingHandler()}
                                                style={{
                                                    padding: '10px 14px', textAlign: 'left', fontWeight: 700,
                                                    color: '#475569', cursor: 'pointer', whiteSpace: 'nowrap', userSelect: 'none',
                                                }}
                                            >
                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                {{ asc: ' ▲', desc: ' ▼' }[header.column.getIsSorted() as string] ?? ''}
                                            </th>
                                        ))}
                                    </tr>
                                ))}
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr><td colSpan={columns.length} style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Loading…</td></tr>
                                ) : rows.length === 0 ? (
                                    <tr><td colSpan={columns.length} style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontStyle: 'italic' }}>No data available</td></tr>
                                ) : (
                                    table.getRowModel().rows.map((row) => (
                                        <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                            {row.getVisibleCells().map((cell) => (
                                                <td key={cell.id} style={{ padding: '8px 14px', whiteSpace: 'nowrap', color: '#334155' }}>
                                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                </td>
                                            ))}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderTop: '1px solid #e2e8f0', flexWrap: 'wrap', gap: 12 }}>
                        <div style={{ fontSize: 12, color: '#64748b' }}>
                            {total.toLocaleString()} total rows
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <button style={pagerBtnStyle} onClick={() => setCurrentPage(0)} disabled={currentPage === 0}>First</button>
                            <button style={pagerBtnStyle} onClick={() => setCurrentPage((p) => Math.max(0, p - 1))} disabled={currentPage === 0}>Prev</button>
                            <span style={{ fontSize: 13, color: '#374151' }}>Page {currentPage + 1} of {totalPages}</span>
                            <button style={pagerBtnStyle} onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))} disabled={currentPage >= totalPages - 1}>Next</button>
                            <button style={pagerBtnStyle} onClick={() => setCurrentPage(totalPages - 1)} disabled={currentPage >= totalPages - 1}>Last</button>
                        </div>
                        <div>
                            <select
                                value={pageSize}
                                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(0); }}
                                style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13 }}
                            >
                                {PAGE_SIZE_OPTIONS.map((size) => (
                                    <option key={size} value={size}>{size} / page</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default RevProDrilldown;
