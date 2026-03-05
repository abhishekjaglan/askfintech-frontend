/**
 * Entries by Region — stacked bar chart (region × entry type).
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchRegionBreakdown, type MJEFilters, type RegionByEntryTypeRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props { filters: MJEFilters; granularity: Granularity; }

const EntriesByRegionCard: React.FC<Props> = ({ filters, granularity }) => {
    const [byEntryType, setByEntryType] = useState<RegionByEntryTypeRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchRegionBreakdown(filters, granularity)
            .then(d => { if (!cancelled) setByEntryType(d.byEntryType); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    const option = useMemo(() => {
        if (!byEntryType.length) return null;
        const regions = [...new Set(byEntryType.map(r => r.region))];
        const types = [...new Set(byEntryType.map(r => r.entry_type))];
        const regionTotals: Record<string, number> = {};
        byEntryType.forEach(r => { regionTotals[r.region] = (regionTotals[r.region] || 0) + r.entry_count; });
        const sortedRegions = [...regions].sort((a, b) => (regionTotals[b] || 0) - (regionTotals[a] || 0));
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: types, bottom: 0, textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 120 },
            xAxis: { type: 'category' as const, data: sortedRegions, axisLabel: { rotate: 15, fontSize: 13, color: '#334155', fontWeight: 600 as const, margin: 40 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: types.map((t, i) => ({
                name: t, type: 'bar' as const, stack: 'entries', emphasis: { focus: 'series' as const },
                data: sortedRegions.map(reg => {
                    const row = byEntryType.find(r => r.region === reg && r.entry_type === t);
                    return row ? row.entry_count : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length], borderRadius: i === types.length - 1 ? [4, 4, 0, 0] : 0 },
            })),
        };
    }, [byEntryType]);

    const handleExportCSV = () => {
        exportToCSV(byEntryType, 'entries_by_region', [
            { key: 'region', header: 'Region' },
            { key: 'entry_type', header: 'Entry Type' },
            { key: 'entry_count', header: 'Entry Count' },
            { key: 'usd_volume', header: 'USD Volume' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'entries_by_region', {
                title: 'Journal Entries by Region',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section 
            title="Journal Entries by Region" 
            subtitle="Stacked by GL account type — each bar shows total distinct journal entries per region"
            headerRight={
                <CardExportMenu 
                    onExportCSV={handleExportCSV} 
                    onExportPDF={handleExportPDF}
                    disabled={loading || !byEntryType.length}
                />
            }
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? <ReactECharts option={option} style={{ height: 420 }} /> : <NoData />}
            </div>
        </Section>
    );
};

export default EntriesByRegionCard;
