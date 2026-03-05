/**
 * Top Users Table — sortable, paginated data table showing top users with all details.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
    useReactTable, getCoreRowModel, getSortedRowModel,
    getFilteredRowModel, getPaginationRowModel,
    flexRender, createColumnHelper,
    type SortingState,
    type HeaderGroup, type Header, type Row,
} from '@tanstack/react-table';
import { fetchUserActivity, type MJEFilters, type UserActivityRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, fmtUSD, fmtNum, pageBtnStyle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props { filters: MJEFilters; granularity: Granularity; }

const TopUsersTableCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<UserActivityRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [sorting, setSorting] = useState<SortingState>([{ id: 'entry_count', desc: true }]);
    const tableRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchUserActivity(filters, 20, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    const columnHelper = createColumnHelper<UserActivityRow>();

    const columns = useMemo(() => [
        columnHelper.accessor('user_id', {
            header: 'User ID',
            cell: info => info.getValue() || '—',
        }),
        columnHelper.accessor('employee_name', {
            header: 'Employee Name',
            cell: info => info.getValue() || '—',
        }),
        columnHelper.accessor('employee_type', {
            header: 'Type',
            cell: info => {
                const val = info.getValue();
                if (!val) return '—';
                const isNCR = val === 'NCR Employee';
                const label = isNCR ? 'NCR Employee' : 'Accenture';
                const bgColor = isNCR ? '#0369a1' : '#7c3aed';
                return (
                    <span style={{
                        background: bgColor,
                        color: '#fff',
                        padding: '2px 8px',
                        borderRadius: 4,
                        fontSize: 11,
                        fontWeight: 600,
                    }}>
                        {label}
                    </span>
                );
            },
        }),
        columnHelper.accessor('hr_department', {
            header: 'Department',
            cell: info => info.getValue() || '—',
        }),
        columnHelper.accessor('manager_level_03', {
            header: 'Manager',
            cell: info => info.getValue() || '—',
        }),
        columnHelper.accessor('entry_count', {
            header: 'Entry Count',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.accessor('usd_volume', {
            header: 'USD Volume',
            cell: info => fmtUSD(info.getValue()),
        }),
        columnHelper.accessor('unique_accounts', {
            header: 'Unique Accounts',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.accessor('unique_regions', {
            header: 'Unique Regions',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.accessor('unique_entry_types', {
            header: 'Entry Types',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.accessor('active_periods', {
            header: 'Active Periods',
            cell: info => fmtNum(info.getValue()),
        }),
    ], []);

    const table = useReactTable({
        data, columns,
        state: { sorting },
        onSortingChange: setSorting,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: { pagination: { pageSize: 10 } },
    });

    const handleExportCSV = () => {
        const exportData = data.map(row => ({
            ...row,
            employee_type_display: row.employee_type === 'NCR Employee' ? 'NCR Employee' : (row.employee_type ? 'Accenture' : ''),
        }));
        exportToCSV(exportData, 'top_users_table', [
            { key: 'user_id', header: 'User ID' },
            { key: 'employee_name', header: 'Employee Name' },
            { key: 'employee_type_display', header: 'Type' },
            { key: 'hr_department', header: 'Department' },
            { key: 'manager_level_03', header: 'Manager' },
            { key: 'entry_count', header: 'Entry Count' },
            { key: 'usd_volume', header: 'USD Volume' },
            { key: 'unique_accounts', header: 'Unique Accounts' },
            { key: 'unique_regions', header: 'Unique Regions' },
            { key: 'unique_entry_types', header: 'Entry Types' },
            { key: 'active_periods', header: 'Active Periods' },
        ]);
    };

    const handleExportPDF = async () => {
        if (tableRef.current) {
            await exportToPDF(tableRef.current, `top-users-${new Date().toISOString().slice(0, 10)}`, {
                title: 'Top Users — Detailed View',
                orientation: 'landscape',
                format: 'a3',
            });
        }
    };

    return (
        <Section
            title="Top Users — Detailed Table"
            full
            headerRight={data.length > 0 ? (
                <CardExportMenu
                    onExportCSV={handleExportCSV}
                    onExportPDF={handleExportPDF}
                />
            ) : undefined}
        >
            {loading ? <Spinner /> : data.length > 0 ? (
                <div ref={tableRef}>
                    <div style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                            <thead>
                                {table.getHeaderGroups().map((hg: HeaderGroup<UserActivityRow>) => (
                                    <tr key={hg.id}>
                                        {hg.headers.map((header: Header<UserActivityRow, unknown>) => (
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
                                {table.getRowModel().rows.map((row: Row<UserActivityRow>, idx: number) => (
                                    <tr key={row.id} style={{
                                        borderBottom: '1px solid #f1f5f9',
                                        background: idx % 2 === 0 ? '#ffffff' : '#fafbfc',
                                        transition: 'background 0.1s',
                                    }}
                                    onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.background = '#f0f4ff'; }}
                                    onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.background = idx % 2 === 0 ? '#ffffff' : '#fafbfc'; }}
                                    >
                                        {row.getVisibleCells().map(cell => (
                                            <td key={cell.id} style={{ padding: '10px 14px', color: '#475569' }}>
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
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        marginTop: 14, padding: '0 4px', fontSize: 13, color: '#64748b',
                    }}>
                        <span>
                            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
                            {' '} ({data.length} users)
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

export default TopUsersTableCard;
