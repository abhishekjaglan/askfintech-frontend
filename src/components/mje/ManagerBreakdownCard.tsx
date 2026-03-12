/**
 * Manager Breakdown — grouped bar chart (Top 10 managers).
 * Shows entry count, total users, and USD volume per manager.
 * Click a bar to drill down into that manager's entries.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchManagerBreakdown, type MJEFilters, type ManagerBreakdownRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const ManagerBreakdownCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<ManagerBreakdownRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchManagerBreakdown(filters, 10, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.dataIndex !== undefined) {
            const sorted = [...data].sort((a, b) => b.total_entries - a.total_entries).slice(0, 10);
            const row = sorted[params.dataIndex];
            if (row?.manager) {
                onDrilldown('manager', row.manager);
            }
        }
    }, [onDrilldown, data]);

    const option = useMemo(() => {
        if (!data.length) return null;

        const sorted = [...data].sort((a, b) => b.total_entries - a.total_entries).slice(0, 10);

        return {
            tooltip: {
                trigger: 'axis' as const,
                axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 13 },
                formatter: (params: any) => {
                    const idx = params[0]?.dataIndex ?? 0;
                    const row = sorted[idx];
                    if (!row) return '';
                    return `<strong>${row.manager || 'Unknown'}</strong>`
                        + `<br/>Entries: <strong>${row.total_entries.toLocaleString()}</strong>`
                        + `<br/>Users: <strong>${row.user_count.toLocaleString()}</strong>`
                        + `<br/>USD Volume: <strong>$${Number(row.total_usd_volume).toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>`;
                },
            },
            grid: { left: 80, right: 40, top: 30, bottom: 60 },
            xAxis: {
                type: 'category' as const,
                data: sorted.map(r => {
                    const name = r.manager || 'Unknown';
                    return name.length > 20 ? name.slice(0, 20) + '\u2026' : name;
                }),
                axisLabel: { rotate: 45, fontSize: 11, color: '#334155', fontWeight: 500 as const, interval: 0 },
                axisLine: { lineStyle: { color: '#cbd5e1' } },
            },
            yAxis: {
                type: 'value' as const,
                name: 'Journal Entries',
                nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 },
                axisLabel: { color: '#475569', fontSize: 12 },
                splitLine: { lineStyle: { color: '#f1f5f9' } },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => ({
                    value: r.total_entries,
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
    }, [data]);

    const handleExportCSV = useCallback(() => {
        exportToCSV(data, 'manager_breakdown', [
            { key: 'manager', header: 'Manager' },
            { key: 'user_count', header: 'Users' },
            { key: 'total_entries', header: 'Entry Count' },
            { key: 'total_usd_volume', header: 'USD Volume' },
            { key: 'unique_accounts', header: 'Unique Accounts' },
            { key: 'unique_regions', header: 'Unique Regions' },
            { key: 'active_periods', header: 'Active Periods' },
        ]);
    }, [data]);

    const handleExportPDF = useCallback(async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, `manager-breakdown-${new Date().toISOString().slice(0, 10)}`, {
                title: 'Activity by Manager',
                orientation: 'landscape',
                format: 'a4',
            });
        }
    }, []);

    return (
        <Section
            title="Activity by Manager (Top 10)"
            subtitle="Entry count per manager. Hover for users & USD volume. Click to drill down."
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
        </Section>
    );
};

export default ManagerBreakdownCard;
