/**
 * Region Trends Over Time — multi-series line chart.
 * Each line represents a region. X-axis = dates, Y-axis = journal count.
 * Same visual pattern as EntryTypeTrendsCard but grouped by region.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchRegionDayTrends, type MJEFilters, type RegionDayTrendRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, fmtDate, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    groupBy: 'day' | 'week' | 'month';
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const RegionTrendsCard: React.FC<Props> = ({ filters, groupBy, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<RegionDayTrendRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const [localGroupBy, setLocalGroupBy] = useState<'day' | 'week' | 'month'>(groupBy);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchRegionDayTrends(filters, localGroupBy, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGroupBy, localGranularity]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.seriesName) {
            onDrilldown('region', params.seriesName);
        }
    }, [onDrilldown]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const regions = [...new Set(data.map(r => r.region))];
        const periods = [...new Set(data.map(r => fmtDate(r.period)))].sort();
        return {
            tooltip: { trigger: 'axis' as const, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: regions, bottom: 0, textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 80 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 12, color: '#475569', fontWeight: 700 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journals', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            dataZoom: [{ type: 'inside' as const, start: 0, end: 100 }, { type: 'slider' as const, height: 20, bottom: 28, borderColor: '#e2e8f0', fillerColor: 'rgba(37,99,235,0.08)', handleStyle: { color: '#2563eb' } }],
            animationDuration: 800, animationEasing: 'cubicInOut' as const,
            series: regions.map((region, i) => ({
                name: region, type: 'line' as const, smooth: true, symbol: 'circle', symbolSize: 7,
                lineStyle: { width: 2.5 },
                data: periods.map(p => {
                    const row = data.find(r => fmtDate(r.period) === p && r.region === region);
                    return row ? row.journal_count : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] },
                areaStyle: { opacity: 0.08 },
            })),
        };
    }, [data]);

    const handleExportCSV = () => {
        exportToCSV(data.map(r => ({ ...r, period: fmtDate(r.period) })), 'region_trends_over_time', [
            { key: 'period', header: 'Period' },
            { key: 'region', header: 'Region' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'region_trends_over_time', {
                title: 'Region Trends Over Time',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section
            title="Region Trends Over Time"
            full
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                        {(['day', 'week', 'month'] as const).map(g => (
                            <button
                                key={g}
                                onClick={() => setLocalGroupBy(g)}
                                style={{
                                    padding: '4px 12px', borderRadius: 16, border: '1px solid #d1d5db',
                                    background: localGroupBy === g ? '#1e3a5f' : '#f8fafc',
                                    color: localGroupBy === g ? '#fff' : '#64748b',
                                    fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
                                }}
                            >
                                {g.charAt(0).toUpperCase() + g.slice(1)}
                            </button>
                        ))}
                    </div>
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

export default RegionTrendsCard;
