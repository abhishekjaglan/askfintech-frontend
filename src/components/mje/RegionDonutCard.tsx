/**
 * Region Distribution — donut chart.
 */
import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchRegionBreakdown, type MJEFilters, type RegionRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID } from './shared';

interface Props { filters: MJEFilters; granularity: Granularity; }

const RegionDonutCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<RegionRow[]>([]);
    const [loading, setLoading] = useState(true);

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
            legend: { orient: 'vertical' as const, right: 10, top: 'center' as const, textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 } },
            series: [{
                type: 'pie' as const, radius: ['42%', '72%'], center: ['38%', '50%'],
                avoidLabelOverlap: true,
                itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 3 },
                label: { show: true, fontSize: 11, color: '#475569', formatter: '{b}\n{d}%' },
                labelLine: { length: 15, length2: 10 },
                emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' as const }, scaleSize: 8 },
                data: data.map((r, i) => ({ name: r.region, value: r.entry_count, itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] } })),
            }],
        };
    }, [data]);

    return (
        <Section title="🌍 Region Distribution">
            {loading ? <Spinner /> : option ? <ReactECharts option={option} style={{ height: 340 }} /> : <NoData />}
        </Section>
    );
};

export default RegionDonutCard;
