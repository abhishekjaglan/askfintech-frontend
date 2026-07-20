/**
 * CATM HR Department Breakdown — grouped bar chart showing journal activity
 * by HR department with user counts and USD volumes.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import {
    fetchCATMDepartmentBreakdown,
    type CATMFilters,
    type CATMDepartmentRow,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, CATM_GRADIENT_PAIRS, GranularityToggle, fmtUSD, fmtNum } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string) => void;
}

const PAGE_SIZE = 10;

const CATMDepartmentBreakdownCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<CATMDepartmentRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const [page, setPage] = useState(0);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);
    useEffect(() => setPage(0), [filters, localGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchCATMDepartmentBreakdown(filters, localGranularity)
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
                    return `<strong>${row.department}</strong>`
                        + `<br/>Journals: <strong>${fmtNum(row.total_journals)}</strong>`
                        + `<br/>Users: <strong>${fmtNum(row.user_count)}</strong>`
                        + `<br/>Debits: <strong>${fmtUSD(row.total_dr)}</strong>`
                        + `<br/>Credits: <strong>${fmtUSD(row.total_cr)}</strong>`
                        + `<br/>Ledgers: <strong>${row.unique_ledgers}</strong>`
                        + `<br/>Periods: <strong>${row.active_periods}</strong>`;
                },
            },
            grid: { left: 80, right: 40, top: 30, bottom: 60 },
            xAxis: {
                type: 'category' as const,
                data: pageData.map(r => {
                    const name = r.department || 'Unknown';
                    return name.length > 22 ? name.slice(0, 22) + '\u2026' : name;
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
                                { offset: 0, color: CATM_GRADIENT_PAIRS[i % CATM_GRADIENT_PAIRS.length][0] },
                                { offset: 1, color: CATM_GRADIENT_PAIRS[i % CATM_GRADIENT_PAIRS.length][1] },
                            ],
                        },
                        borderRadius: [6, 6, 0, 0],
                    },
                })),
                barMaxWidth: 50,
                label: {
                    show: true,
                    position: 'top' as const,
                    formatter: (p: any) => {
                        const row = pageData[p.dataIndex];
                        return row ? `${fmtNum(row.total_journals)} (${row.user_count}u)` : '';
                    },
                    fontSize: 10,
                    color: '#475569',
                    fontWeight: 600,
                },
            }],
        };
    }, [pageData]);

    const handleExportCSV = () => {
        exportToCSV(sorted, 'catm_department_breakdown', [
            { key: 'department', header: 'Department' },
            { key: 'user_count', header: 'User Count' },
            { key: 'total_journals', header: 'Total Journals' },
            { key: 'total_dr', header: 'Total Debits' },
            { key: 'total_cr', header: 'Total Credits' },
            { key: 'unique_ledgers', header: 'Unique Ledgers' },
            { key: 'active_periods', header: 'Active Periods' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, `catm_department_breakdown_p${page + 1}`, {
                title: 'CATM Department Breakdown',
                orientation: 'landscape',
            });
        }
    };

    const renderContent = () => {
        if (loading) return <Spinner />;
        if (!data.length) return <NoData />;

        return (
            <>
                <div ref={chartRef}>
                    <ReactECharts
                        option={option!}
                        style={{ height: 380 }}
                        opts={{ renderer: 'canvas' }}
                        onEvents={{ click: handleChartClick }}
                    />
                </div>
                {totalPages > 1 && (
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        gap: 8,
                        marginTop: 12,
                    }}>
                        <button
                            onClick={() => setPage(p => Math.max(0, p - 1))}
                            disabled={page === 0}
                            style={{
                                padding: '4px 12px',
                                fontSize: 12,
                                borderRadius: 6,
                                border: '1px solid #e5e7eb',
                                background: page === 0 ? '#f9fafb' : '#fff',
                                cursor: page === 0 ? 'not-allowed' : 'pointer',
                                opacity: page === 0 ? 0.5 : 1,
                            }}
                        >
                            &larr; Prev
                        </button>
                        <span style={{ fontSize: 12, color: '#6b7280', lineHeight: '28px' }}>
                            {page + 1} / {totalPages}
                        </span>
                        <button
                            onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                            disabled={page >= totalPages - 1}
                            style={{
                                padding: '4px 12px',
                                fontSize: 12,
                                borderRadius: 6,
                                border: '1px solid #e5e7eb',
                                background: page >= totalPages - 1 ? '#f9fafb' : '#fff',
                                cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer',
                                opacity: page >= totalPages - 1 ? 0.5 : 1,
                            }}
                        >
                            Next &rarr;
                        </button>
                    </div>
                )}
            </>
        );
    };

    return (
        <CATMSection
            title="Department Breakdown"
            subtitle="Journal activity by HR department (from employee hierarchy)"
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <GranularityToggle value={localGranularity} onChange={setLocalGranularity} />
                    <CardExportMenu
                        onExportCSV={handleExportCSV}
                        onExportPDF={handleExportPDF}
                        disabled={loading || !data.length}
                    />
                </div>
            }
        >
            {renderContent()}
        </CATMSection>
    );
};

export default CATMDepartmentBreakdownCard;
