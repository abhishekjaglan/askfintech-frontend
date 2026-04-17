/**
 * Region Month Comparison — side-by-side bars comparing latest month vs previous month per region.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import {
    fetchRegionBreakdown,
    type MJEFilters,
    type RegionByPeriodComparison,
    type Granularity,
} from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

/** Format period number (YYYYMM) to readable string like "Jan 2026" */
function formatPeriod(period: number): string {
    const str = String(period);
    const year = str.slice(0, 4);
    const month = parseInt(str.slice(4, 6), 10);
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${monthNames[month - 1]} ${year}`;
}

const CURRENT_COLOR = '#6366f1';  // indigo
const PREVIOUS_COLOR = '#c7d2fe'; // light indigo

const RegionMonthComparisonCard: React.FC<Props> = ({
    filters,
    granularity: defaultGranularity,
    onDrilldown,
}) => {
    const [byPeriod, setByPeriod] = useState<RegionByPeriodComparison | null>(null);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        // Always fetch with comparisonPeriods=2 for current vs previous
        fetchRegionBreakdown(filters, localGranularity, 2)
            .then(d => { if (!cancelled) setByPeriod(d.byPeriod); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const { option, periods } = useMemo(() => {
        if (!byPeriod || !byPeriod.data.length || byPeriod.periods.length < 2) {
            return { option: null, periods: [] };
        }

        const sortedPeriods = [...byPeriod.periods].sort((a, b) => a - b);
        const prevPeriod = sortedPeriods[sortedPeriods.length - 2]!;
        const currPeriod = sortedPeriods[sortedPeriods.length - 1]!;

        // Use pre-aggregated totals (region × period) to avoid double-counting
        // headers that span multiple entry types
        const regionTotals: Record<string, Record<number, number>> = {};
        if (byPeriod.totals && byPeriod.totals.length > 0) {
            byPeriod.totals.forEach(row => {
                if (!regionTotals[row.region]) regionTotals[row.region] = {};
                regionTotals[row.region][row.period] = row.journal_count;
            });
        } else {
            // Fallback for older backend that doesn't provide totals
            byPeriod.data.forEach(row => {
                if (!regionTotals[row.region]) regionTotals[row.region] = {};
                regionTotals[row.region][row.period] = (regionTotals[row.region][row.period] || 0) + row.journal_count;
            });
        }

        const regions = Object.keys(regionTotals);
        // Sort by current period total descending
        regions.sort((a, b) => (regionTotals[b]?.[currPeriod] ?? 0) - (regionTotals[a]?.[currPeriod] ?? 0));

        const prevData = regions.map(r => regionTotals[r]?.[prevPeriod] ?? 0);
        const currData = regions.map(r => regionTotals[r]?.[currPeriod] ?? 0);

        const prevLabel = formatPeriod(prevPeriod);
        const currLabel = formatPeriod(currPeriod);

        return {
            periods: [prevPeriod, currPeriod],
            option: {
                tooltip: {
                    trigger: 'axis' as const,
                    axisPointer: { type: 'shadow' as const },
                    backgroundColor: 'rgba(255,255,255,0.97)',
                    borderColor: '#e5e7eb',
                    textStyle: { color: '#1e293b', fontSize: 13 },
                    formatter: (params: any) => {
                        if (!Array.isArray(params) || params.length === 0) return '';
                        const region = params[0].axisValue;
                        let html = `<strong>${region}</strong><br/>`;
                        params.forEach((p: any) => {
                            const pct = prevData[p.dataIndex] > 0
                                ? ((currData[p.dataIndex] - prevData[p.dataIndex]) / prevData[p.dataIndex] * 100).toFixed(1)
                                : null;
                            html += `<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${p.color};margin-right:6px;"></span>`;
                            html += `${p.seriesName}: <strong>${(p.value || 0).toLocaleString()}</strong>`;
                            if (p.seriesIndex === 1 && pct !== null) {
                                const sign = Number(pct) >= 0 ? '+' : '';
                                const color = Number(pct) >= 0 ? '#ef4444' : '#22c55e';
                                html += ` <span style="color:${color};font-weight:700;margin-left:4px">(${sign}${pct}%)</span>`;
                            }
                            html += '<br/>';
                        });
                        return html;
                    },
                },
                legend: {
                    data: [prevLabel, currLabel],
                    bottom: 0,
                    textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 },
                },
                grid: { left: 70, right: 30, top: 40, bottom: 60 },
                xAxis: {
                    type: 'category' as const,
                    data: regions,
                    axisLabel: { rotate: 15, fontSize: 13, color: '#334155', fontWeight: 600 as const, margin: 20 },
                    axisLine: { lineStyle: { color: '#cbd5e1' } },
                },
                yAxis: {
                    type: 'value' as const,
                    name: 'Journals',
                    nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 },
                    axisLabel: { color: '#475569', fontSize: 12 },
                    splitLine: { lineStyle: { color: '#f1f5f9' } },
                },
                series: [
                    {
                        name: prevLabel,
                        type: 'bar' as const,
                        data: prevData,
                        itemStyle: { color: PREVIOUS_COLOR, borderRadius: [4, 4, 0, 0] },
                        barGap: '20%',
                        cursor: onDrilldown ? 'pointer' : 'default',
                    },
                    {
                        name: currLabel,
                        type: 'bar' as const,
                        data: currData,
                        itemStyle: { color: CURRENT_COLOR, borderRadius: [4, 4, 0, 0] },
                        cursor: onDrilldown ? 'pointer' : 'default',
                        label: {
                            show: true,
                            position: 'top' as const,
                            fontSize: 11,
                            fontWeight: 600,
                            color: '#475569',
                            formatter: (p: any) => {
                                const prev = prevData[p.dataIndex] || 0;
                                const curr = p.value || 0;
                                if (prev === 0) return '';
                                const pct = ((curr - prev) / prev * 100).toFixed(0);
                                const sign = Number(pct) >= 0 ? '+' : '';
                                return `${sign}${pct}%`;
                            },
                        },
                    },
                ],
            },
        };
    }, [byPeriod, onDrilldown]);

    const handleChartClick = useCallback((params: any) => {
        if (!onDrilldown || !params.name || !periods.length) return;
        const additionalFilters: Record<string, string> = {};
        // Map series index to period
        const periodIdx = params.seriesIndex === 0 ? 0 : 1;
        additionalFilters.period = String(periods[periodIdx]);
        onDrilldown('region', params.name, additionalFilters);
    }, [onDrilldown, periods]);

    const chartEvents = useMemo(() =>
        onDrilldown ? { click: handleChartClick } : undefined,
        [onDrilldown, handleChartClick]
    );

    const handleExportCSV = () => {
        if (!byPeriod) return;
        const exportData = byPeriod.data.map(row => ({
            region: row.region,
            period: formatPeriod(row.period),
            period_raw: row.period,
            entry_type: row.entry_type,
            journal_count: row.journal_count,
            usd_volume: row.usd_volume,
        }));
        exportToCSV(exportData, 'region_month_comparison', [
            { key: 'region', header: 'Region' },
            { key: 'period', header: 'Period' },
            { key: 'entry_type', header: 'Entry Type' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'region_month_comparison', {
                title: 'Region Month-over-Month Comparison',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section
            title="Region Month-over-Month"
            subtitle="Comparing latest month vs previous month by region. Click a bar to drill down."
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <GranularityToggle value={localGranularity} onChange={setLocalGranularity} />
                    <CardExportMenu
                        onExportCSV={handleExportCSV}
                        onExportPDF={handleExportPDF}
                        disabled={loading || !byPeriod?.data.length}
                    />
                </div>
            }
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts option={option} style={{ height: 380 }} onEvents={chartEvents} />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default RegionMonthComparisonCard;
