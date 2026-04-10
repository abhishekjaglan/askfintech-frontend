/**
 * Threshold Company Table Card
 * Parent rows: one per company (total entries, batches, unique posters).
 * Expand: shows dollar buckets with entries, batches, unique posters,
 *         approved batch count, and ordered approver list.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
    useReactTable, getCoreRowModel, getSortedRowModel,
    getFilteredRowModel, getPaginationRowModel,
    flexRender, createColumnHelper,
    type SortingState, type ExpandedState,
    type HeaderGroup, type Header, type Row,
    getExpandedRowModel,
} from '@tanstack/react-table';
import {
    fetchThresholdByCompany,
    fetchThresholdCompanyBuckets,
    type MJEFilters,
    type ThresholdCompanySummaryRow,
    type ThresholdCompanyBucketRow,
    type ThresholdBucketApprover,
    type Granularity,
    type ThresholdColumn,
} from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, fmtNum, pageBtnStyle, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

/** Threshold column options for the toggle */
const THRESHOLD_OPTIONS: { value: ThresholdColumn; label: string; underReview?: boolean }[] = [
    { value: 'net', label: 'Net' },
    { value: 'debit', label: 'Debit' },
    { value: 'credit', label: 'Credit' },
    { value: 'smart', label: 'Smart', underReview: true },
];

const DEFAULT_SUBTITLES: Record<ThresholdColumn, string> = {
    net: 'Based on net USD amounts (debit - credit)',
    debit: 'Based on debit USD amounts only',
    credit: 'Based on credit USD amounts only',
    smart: 'Uses debit if non-zero, then credit, then net',
};

const ThresholdColumnToggle: React.FC<{
    value: ThresholdColumn;
    onChange: (v: ThresholdColumn) => void;
}> = ({ value, onChange }) => (
    <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
        {THRESHOLD_OPTIONS.map(opt => (
            <button
                key={opt.value}
                onClick={() => onChange(opt.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    value === opt.value
                        ? opt.value === 'smart'
                            ? 'bg-amber-500 text-white shadow-sm'
                            : 'bg-white text-indigo-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                }`}
                title={DEFAULT_SUBTITLES[opt.value]}
            >
                {opt.label}
                {opt.underReview && value === opt.value && (
                    <span className="ml-1 text-[10px] opacity-80">⚠</span>
                )}
            </button>
        ))}
    </div>
);

const CompanyFilter: React.FC<{
    value: string;
    onChange: (v: string) => void;
}> = ({ value, onChange }) => (
    <input
        type="text"
        placeholder="Filter companies..."
        value={value}
        onChange={e => onChange(e.target.value)}
        className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        style={{ width: 180 }}
    />
);

/** Render a single approver badge */
const ApproverBadge: React.FC<{ approver: ThresholdBucketApprover }> = ({ approver }) => (
    <span className="inline-flex items-center gap-1 bg-white border border-gray-200 rounded-full px-2.5 py-1 text-xs">
        <span className="w-5 h-5 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-[10px]">
            {approver.approval_order}
        </span>
        <span className="text-gray-800 font-medium truncate max-w-[140px]" title={approver.user_name || approver.user_id}>
            {approver.user_name || approver.user_id}
        </span>
        <span className="text-gray-400 text-[10px]">({approver.approval_count})</span>
    </span>
);

/** Expanded detail: bucket rows with approver lists */
const BucketDetail: React.FC<{
    buckets: ThresholdCompanyBucketRow[];
    loading: boolean;
}> = ({ buckets, loading }) => {
    if (loading) {
        return (
            <div className="flex items-center justify-center py-6 text-gray-500 text-sm">
                Loading bucket details...
            </div>
        );
    }
    if (buckets.length === 0) {
        return (
            <div className="flex items-center justify-center py-6 text-gray-400 text-sm italic">
                No bucket data found for this company
            </div>
        );
    }

    return (
        <div className="py-3 px-4">
            <table className="w-full text-sm">
                <thead>
                    <tr className="text-xs text-gray-500 border-b border-gray-200">
                        <th className="text-left py-2 px-3 font-semibold w-[130px]">Dollar Bucket</th>
                        <th className="text-right py-2 px-3 font-semibold w-[80px]">Entries</th>
                        <th className="text-right py-2 px-3 font-semibold w-[80px]">Batches</th>
                        <th className="text-right py-2 px-3 font-semibold w-[80px]">Posters</th>
                        <th className="text-right py-2 px-3 font-semibold w-[90px]">Approved</th>
                        <th className="text-left py-2 px-3 font-semibold">Approvers (in order)</th>
                    </tr>
                </thead>
                <tbody>
                    {buckets.map(bucket => (
                        <tr key={bucket.bucket_id} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                                    {bucket.dollar_bucket}
                                </span>
                            </td>
                            <td className="text-right py-2.5 px-3 text-gray-700">{fmtNum(bucket.entry_count)}</td>
                            <td className="text-right py-2.5 px-3 text-gray-700">{fmtNum(bucket.batch_count)}</td>
                            <td className="text-right py-2.5 px-3 text-gray-700">{fmtNum(bucket.unique_posters)}</td>
                            <td className="text-right py-2.5 px-3">
                                <span className={bucket.approved_batches > 0 ? 'text-green-700 font-medium' : 'text-gray-400'}>
                                    {fmtNum(bucket.approved_batches)}
                                </span>
                            </td>
                            <td className="py-2.5 px-3">
                                {bucket.approvers.length === 0 ? (
                                    <span className="text-gray-400 text-xs italic">No approvers</span>
                                ) : (
                                    <div className="flex flex-wrap gap-1.5">
                                        {bucket.approvers.map(a => (
                                            <ApproverBadge key={`${a.user_id}-${a.approval_order}`} approver={a} />
                                        ))}
                                    </div>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

const ThresholdCompanyTableCard: React.FC<Props> = ({
    filters,
    granularity: defaultGranularity,
}) => {
    const [data, setData] = useState<ThresholdCompanySummaryRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [sorting, setSorting] = useState<SortingState>([{ id: 'total_entries', desc: true }]);
    const [expanded, setExpanded] = useState<ExpandedState>({});
    const [globalFilter, setGlobalFilter] = useState('');
    const tableRef = useRef<HTMLDivElement>(null);

    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const [thresholdColumn, setThresholdColumn] = useState<ThresholdColumn>('net');

    // Bucket details cache: key = company_name
    const [bucketCache, setBucketCache] = useState<Record<string, ThresholdCompanyBucketRow[]>>({});
    const [bucketLoading, setBucketLoading] = useState<Record<string, boolean>>({});

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    // Fetch company summaries
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setExpanded({});
        setBucketCache({});

        fetchThresholdByCompany(filters, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    // Clear bucket cache when thresholdColumn changes (buckets depend on it)
    useEffect(() => {
        setBucketCache({});
        setExpanded({});
    }, [thresholdColumn]);

    // Fetch bucket details when a company row is expanded
    const fetchBucketsForCompany = useCallback(async (companyName: string) => {
        if (bucketCache[companyName] || bucketLoading[companyName]) return;

        setBucketLoading(prev => ({ ...prev, [companyName]: true }));
        try {
            const buckets = await fetchThresholdCompanyBuckets(
                filters, companyName, localGranularity, thresholdColumn
            );
            setBucketCache(prev => ({ ...prev, [companyName]: buckets }));
        } catch (err) {
            console.warn('Failed to fetch bucket details:', err);
            setBucketCache(prev => ({ ...prev, [companyName]: [] }));
        } finally {
            setBucketLoading(prev => ({ ...prev, [companyName]: false }));
        }
    }, [filters, localGranularity, thresholdColumn, bucketCache, bucketLoading]);

    const isRowExpanded = useCallback((rowId: string): boolean => {
        if (expanded === true) return true;
        return !!expanded[rowId];
    }, [expanded]);

    const handleRowClick = useCallback((row: Row<ThresholdCompanySummaryRow>) => {
        const rowId = row.id;
        const currentlyExpanded = isRowExpanded(rowId);

        if (!currentlyExpanded) {
            fetchBucketsForCompany(row.original.company_name);
        }

        setExpanded(prev => {
            const prevObj = prev === true ? {} : prev;
            return { ...prevObj, [rowId]: !currentlyExpanded };
        });
    }, [isRowExpanded, fetchBucketsForCompany]);

    const columnHelper = createColumnHelper<ThresholdCompanySummaryRow>();

    const columns = useMemo(() => [
        columnHelper.accessor('company_name', {
            header: 'Company',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('total_entries', {
            header: 'Entries',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.accessor('total_batches', {
            header: 'Batches',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.accessor('unique_posters', {
            header: 'Unique Posters',
            cell: info => fmtNum(info.getValue()),
        }),
        columnHelper.display({
            id: 'expand',
            header: '',
            cell: info => (
                <span className="text-gray-400 hover:text-indigo-600 cursor-pointer">
                    {isRowExpanded(info.row.id) ? '▼' : '▶'}
                </span>
            ),
        }),
    ], [isRowExpanded, columnHelper]);

    const filteredData = useMemo(() => {
        if (!globalFilter) return data;
        const lower = globalFilter.toLowerCase();
        return data.filter(row => row.company_name?.toLowerCase().includes(lower));
    }, [data, globalFilter]);

    const table = useReactTable({
        data: filteredData,
        columns,
        state: { sorting, expanded },
        onSortingChange: setSorting,
        onExpandedChange: setExpanded,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        getExpandedRowModel: getExpandedRowModel(),
        initialState: { pagination: { pageSize: 20 } },
        getRowCanExpand: () => true,
    });

    const handleExportCSV = () => {
        // Flatten company + bucket data for export
        const rows: Record<string, string | number>[] = [];
        for (const company of data) {
            const buckets = bucketCache[company.company_name] || [];
            if (buckets.length > 0) {
                for (const b of buckets) {
                    rows.push({
                        company_name: company.company_name,
                        dollar_bucket: b.dollar_bucket,
                        entries: b.entry_count,
                        batches: b.batch_count,
                        unique_posters: b.unique_posters,
                        approved_batches: b.approved_batches,
                        approvers: b.approvers.map(a => a.user_name || a.user_id).join(' → '),
                    });
                }
            } else {
                rows.push({
                    company_name: company.company_name,
                    dollar_bucket: '',
                    entries: company.total_entries,
                    batches: company.total_batches,
                    unique_posters: company.unique_posters,
                    approved_batches: '',
                    approvers: '',
                });
            }
        }
        exportToCSV(rows, 'threshold_company_table', [
            { key: 'company_name', header: 'Company' },
            { key: 'dollar_bucket', header: 'Dollar Bucket' },
            { key: 'entries', header: 'Entries' },
            { key: 'batches', header: 'Batches' },
            { key: 'unique_posters', header: 'Unique Posters' },
            { key: 'approved_batches', header: 'Approved Batches' },
            { key: 'approvers', header: 'Approvers (ordered)' },
        ]);
    };

    const handleExportPDF = async () => {
        if (tableRef.current) {
            await exportToPDF(tableRef.current, `threshold-company-${new Date().toISOString().slice(0, 10)}`, {
                title: 'Dollar Threshold by Company — Detailed View',
                orientation: 'landscape',
                format: 'a3',
            });
        }
    };

    const subtitle = DEFAULT_SUBTITLES[thresholdColumn];

    return (
        <Section
            title="Dollar Threshold by Company"
            subtitle={`${subtitle} • Click row to expand bucket details`}
            full
            headerRight={data.length > 0 ? (
                <div className="flex items-center gap-3">
                    <CompanyFilter value={globalFilter} onChange={setGlobalFilter} />
                    <ThresholdColumnToggle value={thresholdColumn} onChange={setThresholdColumn} />
                    <GranularityToggle value={localGranularity} onChange={setLocalGranularity} />
                    <CardExportMenu
                        onExportCSV={handleExportCSV}
                        onExportPDF={handleExportPDF}
                    />
                </div>
            ) : undefined}
        >
            {loading ? <Spinner /> : filteredData.length > 0 ? (
                <div ref={tableRef}>
                    <div style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                            <thead>
                                {table.getHeaderGroups().map((hg: HeaderGroup<ThresholdCompanySummaryRow>) => (
                                    <tr key={hg.id}>
                                        {hg.headers.map((header: Header<ThresholdCompanySummaryRow, unknown>) => (
                                            <th
                                                key={header.id}
                                                onClick={header.column.getCanSort() ? header.column.getToggleSortingHandler() : undefined}
                                                style={{
                                                    padding: '11px 14px',
                                                    textAlign: 'left',
                                                    borderBottom: '2px solid #e2e8f0',
                                                    cursor: header.column.getCanSort() ? 'pointer' : 'default',
                                                    background: '#f8fafc',
                                                    fontWeight: 700,
                                                    color: '#334155',
                                                    whiteSpace: 'nowrap',
                                                    userSelect: 'none',
                                                    fontSize: 12,
                                                }}
                                            >
                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                {{ asc: ' ↑', desc: ' ↓' }[header.column.getIsSorted() as string] ?? ''}
                                            </th>
                                        ))}
                                    </tr>
                                ))}
                            </thead>
                            <tbody>
                                {table.getRowModel().rows.map((row: Row<ThresholdCompanySummaryRow>, idx: number) => {
                                    const rowExpanded = isRowExpanded(row.id);
                                    const companyName = row.original.company_name;
                                    const buckets = bucketCache[companyName] || [];
                                    const isLoadingBuckets = !!bucketLoading[companyName];

                                    return (
                                        <React.Fragment key={row.id}>
                                            <tr
                                                style={{
                                                    borderBottom: rowExpanded ? 'none' : '1px solid #f1f5f9',
                                                    background: rowExpanded ? '#f0f4ff' : idx % 2 === 0 ? '#ffffff' : '#fafbfc',
                                                    transition: 'background 0.1s',
                                                    cursor: 'pointer',
                                                }}
                                                onMouseEnter={e => {
                                                    if (!rowExpanded) {
                                                        (e.currentTarget as HTMLTableRowElement).style.background = '#f0f4ff';
                                                    }
                                                }}
                                                onMouseLeave={e => {
                                                    if (!rowExpanded) {
                                                        (e.currentTarget as HTMLTableRowElement).style.background = idx % 2 === 0 ? '#ffffff' : '#fafbfc';
                                                    }
                                                }}
                                                onClick={() => handleRowClick(row)}
                                            >
                                                {row.getVisibleCells().map(cell => (
                                                    <td key={cell.id} style={{ padding: '10px 14px', color: '#475569' }}>
                                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                    </td>
                                                ))}
                                            </tr>
                                            {rowExpanded && (
                                                <tr style={{ background: '#f8fafc' }}>
                                                    <td colSpan={columns.length} style={{ padding: 0, borderBottom: '1px solid #e2e8f0' }}>
                                                        <BucketDetail
                                                            buckets={buckets}
                                                            loading={isLoadingBuckets}
                                                        />
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    {/* Pagination */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: 14,
                        padding: '0 4px',
                        fontSize: 13,
                        color: '#64748b',
                    }}>
                        <span>
                            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
                            {' '} ({filteredData.length} companies{globalFilter ? ' filtered' : ''})
                        </span>
                        <div style={{ display: 'flex', gap: 6 }}>
                            <button
                                onClick={() => table.previousPage()}
                                disabled={!table.getCanPreviousPage()}
                                style={pageBtnStyle}
                            >
                                ← Prev
                            </button>
                            <button
                                onClick={() => table.nextPage()}
                                disabled={!table.getCanNextPage()}
                                style={pageBtnStyle}
                            >
                                Next →
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <NoData />
            )}
        </Section>
    );
};

export default ThresholdCompanyTableCard;
