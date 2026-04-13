/**
 * Region Distribution — donut chart.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchRegionBreakdown, type MJEFilters, type RegionRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const RegionDonutCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<RegionRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    // Sync with parent granularity when it changes
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchRegionBreakdown(filters, localGranularity)
            .then(d => { if (!cancelled) setData(d.breakdown); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const handleChartClick = useCallback((params: { name?: string }) => {
        if (onDrilldown && params.name) {
            onDrilldown('region', params.name);
        }
    }, [onDrilldown]);

    const option = useMemo(() => {
        if (!data.length) return null;
        return {
            tooltip: { trigger: 'item' as const, formatter: '{b}: {c} entries ({d}%)', backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { show: false },
            series: [{
                type: 'pie' as const, radius: ['42%', '68%'], center: ['50%', '50%'],
                avoidLabelOverlap: true,
                itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 3 },
                label: { show: true, fontSize: 11, color: '#475569', formatter: '{b}\n{c}', overflow: 'break', width: 90 },
                labelLine: { length: 12, length2: 8, smooth: true },
                emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' as const }, scaleSize: 8 },
                data: data.map((r, i) => ({ name: r.region, value: r.journal_count, itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] } })),
            }],
        };
    }, [data]);

    const handleExportCSV = () => {
        exportToCSV(data, 'region_distribution', [
            { key: 'region', header: 'Region' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
            { key: 'unique_users', header: 'Unique Users' },
            { key: 'unique_accounts', header: 'Unique Accounts' },
            { key: 'unique_entry_types', header: 'Unique Entry Types' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'region_distribution', {
                title: 'Region Distribution',
                orientation: 'portrait',
            });
        }
    };

    return (
        <Section
            title="Region Distribution"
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
                        style={{ height: 340, cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default RegionDonutCard;
