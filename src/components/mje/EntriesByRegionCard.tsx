/**
 * Journals by Region — grouped + stacked bar chart (period × entry type).
 * Each region shows N bars (one per accounting period), with each bar stacked by entry type.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { 
    fetchRegionBreakdown, 
    type MJEFilters, 
    type RegionByPeriodComparison, 
    type Granularity 
} from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
    comparisonPeriods?: number;
}

/** Format period number (YYYYMM) to readable string like "Jan 2026" */
function formatPeriod(period: number): string {
    const str = String(period);
    const year = str.slice(0, 4);
    const month = parseInt(str.slice(4, 6), 10);
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${monthNames[month - 1]} ${year}`;
}

const EntriesByRegionCard: React.FC<Props> = ({ 
    filters, 
    granularity: defaultGranularity, 
    onDrilldown,
    comparisonPeriods = 3 
}) => {
    const [byPeriod, setByPeriod] = useState<RegionByPeriodComparison | null>(null);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    // Sync with parent granularity when it changes
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchRegionBreakdown(filters, localGranularity, comparisonPeriods)
            .then(d => { if (!cancelled) setByPeriod(d.byPeriod); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity, comparisonPeriods]);

    const option = useMemo(() => {
        if (!byPeriod || !byPeriod.data.length) return null;
        
        const { periods, data } = byPeriod;
        const regions = [...new Set(data.map(r => r.region))];
        const entryTypes = [...new Set(data.map(r => r.entry_type))];
        
        // Calculate total journals per region to sort by highest volume
        const regionTotals: Record<string, number> = {};
        data.forEach(r => { regionTotals[r.region] = (regionTotals[r.region] || 0) + r.journal_count; });
        const sortedRegions = [...regions].sort((a, b) => (regionTotals[b] || 0) - (regionTotals[a] || 0));
        
        // Create one series per (period × entryType) combination.
        // Series with the same `stack` value get stacked; different stack values sit side-by-side.
        const series: any[] = [];
        periods.forEach((period, _pIdx) => {
            const periodLabel = formatPeriod(period);
            entryTypes.forEach((et, etIdx) => {
                const isTopOfStack = etIdx === entryTypes.length - 1;
                series.push({
                    name: et,
                    type: 'bar',
                    stack: periodLabel,             // stack by period — groups side-by-side
                    emphasis: { focus: 'series' as const },
                    data: sortedRegions.map(reg => {
                        const row = data.find(r => r.region === reg && r.period === period && r.entry_type === et);
                        return row ? row.journal_count : 0;
                    }),
                    itemStyle: { 
                        color: PALETTE_VIVID[etIdx % PALETTE_VIVID.length],
                        borderRadius: isTopOfStack ? [4, 4, 0, 0] : 0,
                    },
                    cursor: onDrilldown ? 'pointer' : 'default',
                    // Custom data for drill-down
                    _periodValue: period,
                    _entryType: et,
                });
            });
        });

        // Legend: show entry types (de-duped since each entry type appears N times for N periods)
        const legendData = entryTypes;

        return {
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
                    // Group tooltip items by stack (period)
                    const byStack: Record<string, { color: string; name: string; value: number }[]> = {};
                    params.forEach((p: any) => {
                        const stackName = p.seriesId ? series[p.seriesIndex]?.stack || '' : '';
                        if (!byStack[stackName]) byStack[stackName] = [];
                        byStack[stackName].push({ color: p.color, name: p.seriesName, value: p.value || 0 });
                    });
                    for (const [stackName, items] of Object.entries(byStack)) {
                        const total = items.reduce((s, it) => s + it.value, 0);
                        html += `<br/><strong style="font-size:12px">${stackName} (Total: ${total.toLocaleString()})</strong><br/>`;
                        items.forEach(it => {
                            if (it.value > 0) {
                                html += `<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${it.color};margin-right:6px;"></span>${it.name}: <strong>${it.value.toLocaleString()}</strong><br/>`;
                            }
                        });
                    }
                    return html;
                },
            },
            legend: { 
                data: legendData, 
                bottom: 0, 
                textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 } 
            },
            grid: { left: 70, right: 30, top: 40, bottom: 80 },
            // Small period labels above the chart area
            graphic: periods.length > 1 ? [] : [],
            xAxis: { 
                type: 'category' as const, 
                data: sortedRegions, 
                axisLabel: { rotate: 15, fontSize: 13, color: '#334155', fontWeight: 600 as const, margin: 20 }, 
                axisLine: { lineStyle: { color: '#cbd5e1' } } 
            },
            yAxis: { 
                type: 'value' as const, 
                name: 'Journals', 
                nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, 
                axisLabel: { color: '#475569', fontSize: 12 }, 
                splitLine: { lineStyle: { color: '#f1f5f9' } } 
            },
            series,
        };
    }, [byPeriod, onDrilldown]);

    // Chart click handler for drill-down
    const handleChartClick = useCallback((params: any) => {
        if (!onDrilldown || !params.name || !byPeriod) return;
        
        // Determine which period + entry type was clicked
        const seriesIndex = params.seriesIndex;
        const { periods } = byPeriod;
        const entryTypes = [...new Set(byPeriod.data.map(r => r.entry_type))];
        const etCount = entryTypes.length;
        
        // seriesIndex = periodIdx * entryTypes.length + entryTypeIdx
        const periodIdx = Math.floor(seriesIndex / etCount);
        const etIdx = seriesIndex % etCount;
        const period = periods[periodIdx];
        const entryType = entryTypes[etIdx];

        const additionalFilters: Record<string, string> = {};
        if (period) additionalFilters.period = String(period);
        if (entryType) additionalFilters.entryType = entryType;

        onDrilldown('region', params.name, additionalFilters);
    }, [onDrilldown, byPeriod]);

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
        exportToCSV(exportData, 'journals_by_region_period', [
            { key: 'region', header: 'Region' },
            { key: 'period', header: 'Period' },
            { key: 'period_raw', header: 'Period (YYYYMM)' },
            { key: 'entry_type', header: 'Entry Type' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'journals_by_region_period', {
                title: 'Journals by Region (Period Comparison)',
                orientation: 'landscape',
            });
        }
    };

    // Period label chips for context
    const periodLabels = byPeriod?.periods.map(formatPeriod) ?? [];

    return (
        <Section 
            title="Journals by Region" 
            subtitle={
                periodLabels.length > 0
                    ? `Comparing ${periodLabels.join(', ')} — each group of stacked bars shows journals by entry type per region. Click a bar to drill down.`
                    : `Comparing last ${comparisonPeriods} periods — click a bar to drill down.`
            }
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
            {/* Period legend chips */}
            {!loading && byPeriod && byPeriod.periods.length > 1 && (
                <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                    {byPeriod.periods.map((period, i) => (
                        <span key={period} style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '2px 10px', borderRadius: 12,
                            background: '#f1f5f9', color: '#334155',
                            fontSize: 12, fontWeight: 600,
                            border: '1px solid #e2e8f0',
                        }}>
                            <span style={{
                                width: 8, height: 8, borderRadius: 2,
                                background: '#475569',
                                opacity: 0.4 + (i / Math.max(byPeriod.periods.length - 1, 1)) * 0.6,
                            }} />
                            {formatPeriod(period)}
                        </span>
                    ))}
                </div>
            )}
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts 
                        option={option} 
                        style={{ height: 420 }} 
                        onEvents={chartEvents}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default EntriesByRegionCard;
