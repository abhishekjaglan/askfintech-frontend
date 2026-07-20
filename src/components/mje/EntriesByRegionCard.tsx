/**
 * Journals by Region — single aggregated bar per region, stacked by entry type.
 * Shows total journal count per region for the selected period range.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { 
    fetchRegionBreakdown, 
    type MJEFilters, 
    type RegionByEntryTypeRow, 
    type Granularity 
} from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const EntriesByRegionCard: React.FC<Props> = ({ 
    filters, 
    granularity: defaultGranularity, 
    onDrilldown,
}) => {
    const [byEntryType, setByEntryType] = useState<RegionByEntryTypeRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchRegionBreakdown(filters, localGranularity)
            .then(d => { if (!cancelled) setByEntryType(d.byEntryType); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const option = useMemo(() => {
        if (!byEntryType.length) return null;

        const regions = [...new Set(byEntryType.map(r => r.region))];
        const entryTypes = [...new Set(byEntryType.map(r => r.entry_type))];

        // Sort regions by total volume (descending)
        const regionTotals: Record<string, number> = {};
        byEntryType.forEach(r => { regionTotals[r.region] = (regionTotals[r.region] || 0) + r.journal_count; });
        const sortedRegions = [...regions].sort((a, b) => (regionTotals[b] || 0) - (regionTotals[a] || 0));

        // One series per entry type, stacked into a single bar per region
        const series = entryTypes.map((et, etIdx) => {
            const isTop = etIdx === entryTypes.length - 1;
            return {
                name: et,
                type: 'bar' as const,
                stack: 'total',
                emphasis: { focus: 'series' as const },
                data: sortedRegions.map(reg => {
                    const row = byEntryType.find(r => r.region === reg && r.entry_type === et);
                    return row ? row.journal_count : 0;
                }),
                itemStyle: {
                    color: PALETTE_VIVID[etIdx % PALETTE_VIVID.length],
                    borderRadius: isTop ? [4, 4, 0, 0] : 0,
                },
                cursor: onDrilldown ? 'pointer' : 'default',
            };
        });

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
                    const total = params.reduce((s: number, p: any) => s + (p.value || 0), 0);
                    let html = `<strong>${region}</strong> — Total: <strong>${total.toLocaleString()}</strong><br/>`;
                    params.forEach((p: any) => {
                        if (p.value > 0) {
                            html += `<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${p.color};margin-right:6px;"></span>${p.seriesName}: <strong>${p.value.toLocaleString()}</strong><br/>`;
                        }
                    });
                    return html;
                },
            },
            legend: {
                data: entryTypes,
                bottom: 0,
                textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 },
            },
            grid: { left: 70, right: 30, top: 40, bottom: 80 },
            xAxis: {
                type: 'category' as const,
                data: sortedRegions,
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
            series,
        };
    }, [byEntryType, onDrilldown]);

    const handleChartClick = useCallback((params: any) => {
        if (!onDrilldown || !params.name) return;
        const additionalFilters: Record<string, string> = {};
        if (params.seriesName) additionalFilters.entryType = params.seriesName;
        onDrilldown('region', params.name, additionalFilters);
    }, [onDrilldown]);

    const chartEvents = useMemo(() =>
        onDrilldown ? { click: handleChartClick } : undefined,
        [onDrilldown, handleChartClick]
    );

    const handleExportCSV = () => {
        exportToCSV(byEntryType, 'journals_by_region', [
            { key: 'region', header: 'Region' },
            { key: 'entry_type', header: 'Entry Type' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'journals_by_region', {
                title: 'Journals by Region',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section
            title="Journals by Region"
            subtitle="Total journals per region stacked by entry type. Click a bar to drill down."
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <GranularityToggle value={localGranularity} onChange={setLocalGranularity} />
                    <CardExportMenu
                        onExportCSV={handleExportCSV}
                        onExportPDF={handleExportPDF}
                        disabled={loading || !byEntryType.length}
                    />
                </div>
            }
        >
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
