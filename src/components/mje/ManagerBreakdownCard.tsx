/**
 * HR Department Breakdown — grouped bar chart (Top 10 departments).
 * Shows journal count, total users, and USD volume per HR department.
 * Click a bar to drill down into that department's journals.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchHRDepartmentBreakdown, type MJEFilters, type HRDepartmentBreakdownRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const PAGE_SIZE = 10;

const ManagerBreakdownCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<HRDepartmentBreakdownRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const [page, setPage] = useState(0);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    // Reset page when filters change
    useEffect(() => setPage(0), [filters, localGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchHRDepartmentBreakdown(filters, 200, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const sorted = useMemo(() => [...data].sort((a, b) => b.total_journals - a.total_journals), [data]);
    const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    const pageData = useMemo(() => sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [sorted, page]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.dataIndex !== undefined) {
            const row = pageData[params.dataIndex];
            if (row?.department) {
                onDrilldown('hrDepartment', row.department);
            }
        }
    }, [onDrilldown, pageData]);

    const option = useMemo(() => {
        if (!pageData.length) return null;

        return {
            tooltip: {
                trigger: 'axis' as const,
                axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 13 },
                formatter: (params: any) => {
                    const idx = params[0]?.dataIndex ?? 0;
                    const row = pageData[idx];
                    if (!row) return '';
                    return `<strong>${row.department || 'Unknown'}</strong>`
                        + `<br/>Journals: <strong>${row.total_journals.toLocaleString()}</strong>`
                        + `<br/>Users: <strong>${row.user_count.toLocaleString()}</strong>`
                        + `<br/>USD Volume: <strong>$${Number(row.total_usd_volume).toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>`;
                },
            },
            grid: { left: 80, right: 40, top: 30, bottom: 60 },
            xAxis: {
                type: 'category' as const,
                data: pageData.map(r => {
                    const name = r.department || 'Unknown';
                    return name.length > 20 ? name.slice(0, 20) + '\u2026' : name;
                }),
                axisLabel: { rotate: 45, fontSize: 11, color: '#334155', fontWeight: 500 as const, interval: 0 },
                axisLine: { lineStyle: { color: '#cbd5e1' } },
            },
            yAxis: {
                type: 'value' as const,
                name: 'Journals',
                nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 },
                axisLabel: { color: '#475569', fontSize: 12 },
                splitLine: { lineStyle: { color: '#f1f5f9' } },
            },
            series: [{
                type: 'bar' as const,
                data: pageData.map((r, i) => ({
                    value: r.total_journals,
                    itemStyle: {
                        color: {
                            type: 'linear' as const, x: 0, y: 0, x2: 0, y2: 1,
                            colorStops: [
                                { offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] },
                                { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] },
                            ],
                        },
                        borderRadius: [4, 4, 0, 0],
                    },
                })),
                barMaxWidth: 32,
                label: { show: true, position: 'top' as const, fontSize: 10, color: '#64748b', formatter: '{c}' },
            }],
        };
    }, [pageData]);

    const handleExportCSV = useCallback(() => {
        exportToCSV(data, 'hr_department_breakdown', [
            { key: 'department', header: 'Department' },
            { key: 'user_count', header: 'Users' },
            { key: 'total_journals', header: 'Journal Count' },
            { key: 'total_usd_volume', header: 'USD Volume' },
            { key: 'unique_accounts', header: 'Unique Accounts' },
            { key: 'unique_regions', header: 'Unique Regions' },
            { key: 'active_periods', header: 'Active Periods' },
        ]);
    }, [data]);

    const handleExportPDF = useCallback(async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, `hr-department-breakdown-${new Date().toISOString().slice(0, 10)}`, {
                title: 'Activity by Department',
                orientation: 'landscape',
                format: 'a4',
            });
        }
    }, []);

    return (
        <Section
            title={`Activity by Department (${sorted.length} total)`}
            subtitle="Journal count per HR department. Hover for users & USD volume. Click to drill down."
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <GranularityToggle value={localGranularity} onChange={setLocalGranularity} />
                    <CardExportMenu
                        onExportCSV={handleExportCSV}
                        onExportPDF={handleExportPDF}
                        disabled={loading || !data.length}
                    />
                </div>
            }
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts
                        option={option}
                        style={{ height: 380, cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
            {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 8, paddingBottom: 4 }}>
                    <button
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        disabled={page === 0}
                        style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid #cbd5e1', background: page === 0 ? '#f1f5f9' : '#fff', color: page === 0 ? '#94a3b8' : '#334155', cursor: page === 0 ? 'default' : 'pointer', fontSize: 13, fontWeight: 500 }}
                    >
                        ◀ Prev
                    </button>
                    <span style={{ fontSize: 13, color: '#475569', fontWeight: 500 }}>
                        Page {page + 1} of {totalPages}
                    </span>
                    <button
                        onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                        disabled={page >= totalPages - 1}
                        style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid #cbd5e1', background: page >= totalPages - 1 ? '#f1f5f9' : '#fff', color: page >= totalPages - 1 ? '#94a3b8' : '#334155', cursor: page >= totalPages - 1 ? 'default' : 'pointer', fontSize: 13, fontWeight: 500 }}
                    >
                        Next ▶
                    </button>
                </div>
            )}
        </Section>
    );
};

export default ManagerBreakdownCard;
