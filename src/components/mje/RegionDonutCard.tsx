/**
 * Region Distribution — donut chart.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchRegionBreakdown, type MJEFilters, type RegionRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props { filters: MJEFilters; granularity: Granularity; }

const RegionDonutCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<RegionRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchRegionBreakdown(filters, granularity)
            .then(d => { if (!cancelled) setData(d.breakdown); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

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
                data: data.map((r, i) => ({ name: r.region, value: r.entry_count, itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] } })),
            }],
        };
    }, [data]);

    const handleExportCSV = () => {
        exportToCSV(data, 'region_distribution', [
            { key: 'region', header: 'Region' },
            { key: 'entry_count', header: 'Entry Count' },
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
                <CardExportMenu
                    onExportCSV={handleExportCSV}
                    onExportPDF={handleExportPDF}
                    disabled={loading || !data.length}
                />
            }
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? <ReactECharts option={option} style={{ height: 340 }} /> : <NoData />}
            </div>
        </Section>
    );
};

export default RegionDonutCard;
