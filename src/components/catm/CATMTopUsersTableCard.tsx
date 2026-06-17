/**
 * CATM Top Users Table — sortable, paginated data table showing top users
 * with employee names resolved from employee_hierarchy.
 * Self-contained: fetches its own data.
 */
import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
    useReactTable, getCoreRowModel, getSortedRowModel,
    getPaginationRowModel, flexRender, createColumnHelper,
    type SortingState,
} from '@tanstack/react-table';
import {
    fetchCATMUserActivity,
    type CATMFilters,
    type CATMUserActivityRow,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, fmtUSD, fmtNum, pageBtnStyle } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string) => void;
}

const CATMTopUsersTableCard: React.FC<Props> = ({ filters, granularity, onDrilldown }) => {
    const [data, setData] = useState<CATMUserActivityRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [sorting, setSorting] = useState<SortingState>([{ id: 'journal_count', desc: true }]);
    const tableRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchCATMUserActivity(filters, 50, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    const handleRowClick = useCallback((row: CATMUserActivityRow) => {
        if (onDrilldown && row.user_id) {
            onDrilldown('createdBy', row.email || row.user_id);
        }
    }, [onDrilldown]);

    const columnHelper = createColumnHelper<CATMUserActivityRow>();

    const columns = useMemo(() => [
        columnHelper.display({
            id: 'name_info',
            header: 'User',
            cell: ({ row }) => {
                const r = row.original;
                const displayName = r.employee_name || r.user_id || '—';
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ fontWeight: 600, fontSize: 12, color: '#1e293b' }}>
                            {displayName}
                        </span>
                        {r.employee_name && (
                            <span style={{
                                fontFamily: 'monospace',
                                fontSize: 10,
                                color: '#94a3b8',
                            }}>
                                {r.user_id}
                            </span>
                        )}
                    </div>
                );
            },
        }),
        columnHelper.accessor('hr_department', {
            header: 'Department',
            cell: info => (
                <span style={{
                    fontSize: 11,
                    color: info.getValue() ? '#334155' : '#94a3b8',
                    fontStyle: info.getValue() ? 'normal' : 'italic',
                }}>
                    {info.getValue() || 'Unknown'}
                </span>
            ),
        }),
        columnHelper.accessor('journal_count', {
            header: 'Journals',
            cell: info => (
                <span style={{ fontWeight: 700, color: '#059669' }}>
                    {fmtNum(info.getValue())}
                </span>
            ),
        }),
        columnHelper.accessor('accounted_dr', {
            header: 'Total Debits',
            cell: info => (
                <span style={{ color: '#0d9488' }}>
                    {fmtUSD(info.getValue())}
                </span>
            ),
        }),
        columnHelper.accessor('accounted_cr', {
            header: 'Total Credits',
            cell: info => (
                <span style={{ color: '#dc2626' }}>
                    {fmtUSD(info.getValue())}
                </span>
            ),
        }),
        columnHelper.display({
            id: 'net_amount',
            header: 'Net Amount',
            cell: ({ row }) => {
                const net = row.original.accounted_dr - row.original.accounted_cr;
                return (
                    <span style={{
                        fontWeight: 600,
                        color: net >= 0 ? '#059669' : '#dc2626',
                    }}>
                        {fmtUSD(net)}
                    </span>
                );
            },
        }),
        columnHelper.accessor('unique_ledgers', {
            header: 'Ledgers',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.accessor('unique_segments', {
            header: 'Segments',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.accessor('active_periods', {
            header: 'Periods',
            cell: info => (
                <span style={{
                    background: '#ecfdf5',
                    color: '#059669',
                    padding: '2px 8px',
                    borderRadius: 10,
                    fontSize: 11,
                    fontWeight: 600,
                }}>
                    {info.getValue()}
                </span>
            ),
        }),
    ], [columnHelper]);

    const table = useReactTable({
        data,
        columns,
        state: { sorting },
        onSortingChange: setSorting,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: { pagination: { pageSize: 10 } },
    });

    const handleExportCSV = () => {
        exportToCSV(data, 'catm_top_users_activity', [
            { key: 'user_id', header: 'User ID' },
            { key: 'email', header: 'Email' },
            { key: 'employee_name', header: 'Employee Name' },
            { key: 'employee_type', header: 'Employee Type' },
            { key: 'hr_department', header: 'HR Department' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'accounted_dr', header: 'Accounted Debits' },
            { key: 'accounted_cr', header: 'Accounted Credits' },
            { key: 'unique_ledgers', header: 'Unique Ledgers' },
            { key: 'unique_segments', header: 'Unique Segments' },
            { key: 'active_periods', header: 'Active Periods' },
        ]);
    };

    const handleExportPDF = async () => {
        if (tableRef.current) {
            await exportToPDF(tableRef.current, 'catm_top_users_activity', {
                title: 'CATM Top Users by Activity',
                orientation: 'landscape',
                format: 'a3',
            });
        }
    };

    const renderContent = () => {
        if (loading) return <Spinner />;
        if (!data.length) return <NoData />;

        return (
            <div ref={tableRef}>
                <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                        <thead>
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={headerGroup.id} style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb' }}>
                                    {headerGroup.headers.map(header => (
                                        <th
                                            key={header.id}
                                            onClick={header.column.getToggleSortingHandler()}
                                            style={{
                                                padding: '10px 12px',
                                                textAlign: 'left',
                                                fontWeight: 600,
                                                cursor: header.column.getCanSort() ? 'pointer' : 'default',
                                                userSelect: 'none',
                                                position: 'sticky',
                                                top: 0,
                                                background: '#f8fafc',
                                                zIndex: 1,
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                {header.column.getIsSorted() === 'asc' && ' ↑'}
                                                {header.column.getIsSorted() === 'desc' && ' ↓'}
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            ))}
                        </thead>
                        <tbody>
                            {table.getRowModel().rows.map((row, idx) => (
                                <tr
                                    key={row.id}
                                    style={{
                                        borderBottom: '1px solid #f1f5f9',
                                        background: idx % 2 === 0 ? '#ffffff' : '#fafafa',
                                        cursor: 'pointer',
                                        transition: 'background 0.15s',
                                    }}
                                    onMouseEnter={e => (e.currentTarget.style.background = '#ecfdf5')}
                                    onMouseLeave={e => (e.currentTarget.style.background = idx % 2 === 0 ? '#ffffff' : '#fafafa')}
                                    onClick={() => handleRowClick(row.original)}
                                >
                                    {row.getVisibleCells().map(cell => (
                                        <td key={cell.id} style={{ padding: '10px 12px' }}>
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: 16,
                    paddingTop: 16,
                    borderTop: '1px solid #e5e7eb',
                }}>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>
                        Showing {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}
                        {' - '}
                        {Math.min(
                            (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                            data.length
                        )}
                        {' of '}{data.length} users
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button
                            onClick={() => table.previousPage()}
                            disabled={!table.getCanPreviousPage()}
                            style={{
                                ...pageBtnStyle,
                                opacity: table.getCanPreviousPage() ? 1 : 0.5,
                                cursor: table.getCanPreviousPage() ? 'pointer' : 'not-allowed',
                            }}
                        >
                            ← Previous
                        </button>
                        <span style={{
                            padding: '5px 12px',
                            fontSize: 12,
                            fontWeight: 600,
                            color: '#374151',
                        }}>
                            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
                        </span>
                        <button
                            onClick={() => table.nextPage()}
                            disabled={!table.getCanNextPage()}
                            style={{
                                ...pageBtnStyle,
                                opacity: table.getCanNextPage() ? 1 : 0.5,
                                cursor: table.getCanNextPage() ? 'pointer' : 'not-allowed',
                            }}
                        >
                            Next →
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <CATMSection
            title="Top Users by Activity"
            subtitle="Users sorted by journal entry count (click row to drill down)"
            headerRight={
                <CardExportMenu
                    onExportCSV={handleExportCSV}
                    onExportPDF={handleExportPDF}
                    disabled={loading || !data.length}
                />
            }
        >
            {renderContent()}
        </CATMSection>
    );
};

export default CATMTopUsersTableCard;
