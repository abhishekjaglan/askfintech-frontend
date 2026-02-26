/**
 * HFM Product Breakdown — horizontal bar chart.
 */
import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchHFMProducts, type MJEFilters, type HFMProductRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT } from './shared';

interface Props { filters: MJEFilters; granularity: Granularity; }

const HFMProductCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<HFMProductRow[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchHFMProducts(filters, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const sorted = [...data].sort((a, b) => a.entry_count - b.entry_count);
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            grid: { left: 200, right: 80, top: 10, bottom: 20 },
            xAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            yAxis: {
                type: 'category' as const,
                data: sorted.map(r => r.hfm_product?.length > 28 ? r.hfm_product.slice(0, 28) + '…' : r.hfm_product),
                axisLabel: { fontSize: 12, color: '#334155', fontWeight: 500 as const },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => ({
                    value: r.entry_count,
                    itemStyle: {
                        color: { type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] }, { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] }] },
                        borderRadius: [0, 6, 6, 0],
                    },
                })),
                barMaxWidth: 22,
                label: { show: true, position: 'right' as const, formatter: '{c}', fontSize: 11, color: '#475569' },
            }],
        };
    }, [data]);

    return (
        <Section title="📦 HFM Product Breakdown" full>
            {loading ? <Spinner /> : option ? <ReactECharts option={option} style={{ height: Math.max(300, data.length * 32) }} /> : <NoData />}
        </Section>
    );
};

export default HFMProductCard;
