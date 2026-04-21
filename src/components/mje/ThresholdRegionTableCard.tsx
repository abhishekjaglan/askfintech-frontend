/**
 * Threshold Region Table Card
 * Parent rows: one per region (total journals).
 * Expand: shows dollar buckets with journal count + approver distribution.
 * Click a bucket row → drills down to header-level data with approver info.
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
    fetchThresholdByRegion,
    fetchThresholdRegionBuckets,
    type MJEFilters,
    type ThresholdRegionSummaryRow,
    type ThresholdCompanyBucketRow,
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

const RegionFilter: React.FC<{
    value: string;
    onChange: (v: string) => void;
}> = ({ value, onChange }) => (
    <input
        type="text"
        placeholder="Filter regions..."
        value={value}
        onChange={e => onChange(e.target.value)}
        className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        style={{ width: 180 }}
    />
);

function approverCountColor(n: number): string {
    if (n === -1) return 'bg-gray-50 text-gray-500 border-gray-300';
    if (n === 0) return 'bg-red-50 text-red-700 border-red-200';
    if (n === 1) return 'bg-amber-50 text-amber-700 border-amber-200';
    if (n === 2) return 'bg-green-50 text-green-700 border-green-200';
    return 'bg-blue-50 text-blue-700 border-blue-200';
}

const BucketDetail: React.FC<{
    regionName: string;
    buckets: ThresholdCompanyBucketRow[];
    loading: boolean;
    onBucketClick: (regionName: string, dollarBucket: string) => void;
}> = ({ regionName, buckets, loading, onBucketClick }) => {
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
                No bucket data found for this region
            </div>
        );
    }

    return (
        <div className="py-3 px-4">
            <table className="w-full text-sm">
                <thead>
                    <tr className="text-xs text-gray-500 border-b border-gray-200">
                        <th className="text-left py-2 px-3 font-semibold w-[130px]">Dollar Bucket</th>
                        <th className="text-right py-2 px-3 font-semibold w-[80px]">Journals</th>
                        <th className="text-left py-2 px-3 font-semibold">Approver Distribution (click bucket to drilldown)</th>
                    </tr>
                </thead>
                <tbody>
                    {buckets.map(bucket => (
                        <tr
                            key={bucket.bucket_id}
                            className="border-b border-gray-100 hover:bg-indigo-50 cursor-pointer transition-colors"
                            onClick={() => onBucketClick(regionName, bucket.dollar_bucket)}
                            title={`Click to drilldown into ${bucket.dollar_bucket} for ${regionName}`}
                        >
                            <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                                    {bucket.dollar_bucket}
                                </span>
                            </td>
                            <td className="text-right py-2.5 px-3 text-gray-700 font-medium">
                                {fmtNum(bucket.journal_count)}
                            </td>
                            <td className="py-2.5 px-3">
                                <div className="flex flex-wrap gap-2">
                                    {bucket.approver_distribution.map(d => (
                                        <span
                                            key={d.approver_count}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${approverCountColor(d.approver_count)}`}
                                        >
                                            {d.approver_count === -1 ? (
                                                <>
                                                    <span className="font-bold">Data N/A</span>
                                                    <span className="opacity-60">:</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="font-bold">{d.approver_count}</span>
                                                    <span className="opacity-70">
                                                        {d.approver_count === 1 ? 'approver' : 'approvers'}:
                                                    </span>
                                                </>
                                            )}
                                            <span className="font-bold">{fmtNum(d.header_count)}</span>
                                            <span className="opacity-60">
                                                {d.header_count === 1 ? 'journal' : 'journals'}
                                            </span>
                                        </span>
                                    ))}
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

const ThresholdRegionTableCard: React.FC<Props> = ({
    filters,
    granularity: defaultGranularity,
    onDrilldown,
}) => {
    const [data, setData] = useState<ThresholdRegionSummaryRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [sorting, setSorting] = useState<SortingState>([{ id: 'total_journals', desc: true }]);
    const [expanded, setExpanded] = useState<ExpandedState>({});
    const [globalFilter, setGlobalFilter] = useState('');
    const tableRef = useRef<HTMLDivElement>(null);

    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const [thresholdColumn, setThresholdColumn] = useState<ThresholdColumn>('smart');

    const [bucketCache, setBucketCache] = useState<Record<string, ThresholdCompanyBucketRow[]>>({});
    const [bucketLoading, setBucketLoading] = useState<Record<string, boolean>>({});

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setExpanded({});
        setBucketCache({});

        fetchThresholdByRegion(filters, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    useEffect(() => {
        setBucketCache({});
        setExpanded({});
    }, [thresholdColumn]);

    const fetchBucketsForRegion = useCallback(async (regionName: string) => {
        if (bucketCache[regionName] || bucketLoading[regionName]) return;

        setBucketLoading(prev => ({ ...prev, [regionName]: true }));
        try {
            const buckets = await fetchThresholdRegionBuckets(
                filters, regionName, localGranularity, thresholdColumn
            );
            setBucketCache(prev => ({ ...prev, [regionName]: buckets }));
        } catch (err) {
            console.warn('Failed to fetch bucket details:', err);
            setBucketCache(prev => ({ ...prev, [regionName]: [] }));
        } finally {
            setBucketLoading(prev => ({ ...prev, [regionName]: false }));
        }
    }, [filters, localGranularity, thresholdColumn, bucketCache, bucketLoading]);

    const isRowExpanded = useCallback((rowId: string): boolean => {
        if (expanded === true) return true;
        return !!expanded[rowId];
    }, [expanded]);

    const handleRowClick = useCallback((row: Row<ThresholdRegionSummaryRow>) => {
        const rowId = row.id;
        const currentlyExpanded = isRowExpanded(rowId);

        if (!currentlyExpanded) {
            fetchBucketsForRegion(row.original.region);
        }

        setExpanded(prev => {
            const prevObj = prev === true ? {} : prev;
            return { ...prevObj, [rowId]: !currentlyExpanded };
        });
    }, [isRowExpanded, fetchBucketsForRegion]);

    const handleBucketDrilldown = useCallback((regionName: string, dollarBucket: string) => {
        if (!onDrilldown) return;
        onDrilldown('region', regionName, {
            dollarBucket,
            dollarBucketColumn: thresholdColumn,
        });
    }, [onDrilldown, thresholdColumn]);

    const [expandAllLoading, setExpandAllLoading] = useState(false);
    const allBucketsLoaded = data.length > 0 && data.every(r => !!bucketCache[r.region]);

    const handleLoadAll = useCallback(async () => {
        const missing = data.filter(r => !bucketCache[r.region] && !bucketLoading[r.region]);
        if (missing.length === 0) return;
        setExpandAllLoading(true);
        try {
            const results = await Promise.all(
                missing.map(r =>
                    fetchThresholdRegionBuckets(filters, r.region, localGranularity, thresholdColumn)
                        .then(buckets => ({ name: r.region, buckets }))
                        .catch(() => ({ name: r.region, buckets: [] as ThresholdCompanyBucketRow[] }))
                )
            );
            setBucketCache(prev => {
                const next = { ...prev };
                for (const r of results) next[r.name] = r.buckets;
                return next;
            });
        } finally {
            setExpandAllLoading(false);
        }
    }, [data, bucketCache, bucketLoading, filters, localGranularity, thresholdColumn]);

    const columnHelper = createColumnHelper<ThresholdRegionSummaryRow>();

    const columns = useMemo(() => [
        columnHelper.accessor('region', {
            header: 'Region',
            cell: info => info.getValue() || '—',
            filterFn: 'includesString',
        }),
        columnHelper.accessor('total_journals', {
            header: 'Total Journals',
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
        return data.filter(row => row.region?.toLowerCase().includes(lower));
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

    const handleExportCSV = async () => {
        const cache = { ...bucketCache };
        const missing = data.filter(r => !cache[r.region]);
        if (missing.length > 0) {
            setExpandAllLoading(true);
            try {
                const results = await Promise.all(
                    missing.map(r =>
                        fetchThresholdRegionBuckets(filters, r.region, localGranularity, thresholdColumn)
                            .then(buckets => ({ name: r.region, buckets }))
                            .catch(() => ({ name: r.region, buckets: [] as ThresholdCompanyBucketRow[] }))
                    )
                );
                for (const r of results) cache[r.name] = r.buckets;
                setBucketCache(cache);
            } finally {
                setExpandAllLoading(false);
            }
        }

        const rows: Record<string, string | number>[] = [];
        for (const region of data) {
            const buckets = cache[region.region] || [];
            if (buckets.length > 0) {
                for (const b of buckets) {
                    for (const d of b.approver_distribution) {
                        rows.push({
                            region: region.region,
                            dollar_bucket: b.dollar_bucket,
                            journals: b.journal_count,
                            approver_count: d.approver_count,
                            header_count: d.header_count,
                        });
                    }
                }
            } else {
                rows.push({
                    region: region.region,
                    dollar_bucket: '',
                    journals: region.total_journals,
                    approver_count: '',
                    header_count: '',
                });
            }
        }
        exportToCSV(rows, 'threshold_region_table', [
            { key: 'region', header: 'Region' },
            { key: 'dollar_bucket', header: 'Dollar Bucket' },
            { key: 'journals', header: 'Journals' },
            { key: 'approver_count', header: '# Approvers' },
            { key: 'header_count', header: '# Journals with N Approvers' },
        ]);
    };

    const handleExportPDF = async () => {
        if (tableRef.current) {
            await exportToPDF(tableRef.current, `threshold-region-${new Date().toISOString().slice(0, 10)}`, {
                title: 'Dollar Threshold by Region',
                orientation: 'landscape',
                format: 'a3',
            });
        }
    };

    const subtitle = DEFAULT_SUBTITLES[thresholdColumn];

    return (
        <Section
            title="Dollar Threshold by Region"
            subtitle={`${subtitle} • Click region to expand, click bucket to drilldown`}
            full
            headerRight={data.length > 0 ? (
                <div className="flex items-center gap-3">
                    <RegionFilter value={globalFilter} onChange={setGlobalFilter} />
                    {!allBucketsLoaded && (
                        <button
                            onClick={handleLoadAll}
                            disabled={expandAllLoading}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                            title="Load bucket details for all regions (required for full CSV export)"
                        >
                            {expandAllLoading ? 'Loading...' : 'Expand All'}
                        </button>
                    )}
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
                                {table.getHeaderGroups().map((hg: HeaderGroup<ThresholdRegionSummaryRow>) => (
                                    <tr key={hg.id}>
                                        {hg.headers.map((header: Header<ThresholdRegionSummaryRow, unknown>) => (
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
                                {table.getRowModel().rows.map((row: Row<ThresholdRegionSummaryRow>, idx: number) => {
                                    const rowExpanded = isRowExpanded(row.id);
                                    const regionName = row.original.region;
                                    const buckets = bucketCache[regionName] || [];
                                    const isLoadingBuckets = !!bucketLoading[regionName];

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
                                                            regionName={regionName}
                                                            buckets={buckets}
                                                            loading={isLoadingBuckets}
                                                            onBucketClick={handleBucketDrilldown}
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
                            {' '} ({filteredData.length} regions{globalFilter ? ' filtered' : ''})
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

export default ThresholdRegionTableCard;
