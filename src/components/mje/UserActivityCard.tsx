/**
 * User Activity — bar chart (Top 20 users).
 */
import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchUserActivity, type MJEFilters, type UserActivityRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT } from './shared';

interface Props { filters: MJEFilters; granularity: Granularity; }

const UserActivityCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<UserActivityRow[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchUserActivity(filters, 20, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    const option = useMemo(() => {
        if (!data.length) return null;
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            grid: { left: 80, right: 40, top: 30, bottom: 60 },
            xAxis: { type: 'category' as const, data: data.map(r => r.user_id), axisLabel: { rotate: 45, fontSize: 11, color: '#334155', fontWeight: 500 as const }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: [{
                type: 'bar' as const,
                data: data.map((r, i) => ({
                    value: r.entry_count,
                    itemStyle: {
                        color: { type: 'linear' as const, x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] }, { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] }] },
                        borderRadius: [4, 4, 0, 0],
                    },
                })),
                barMaxWidth: 32,
                label: { show: true, position: 'top' as const, fontSize: 10, color: '#64748b', formatter: '{c}' },
            }],
        };
    }, [data]);

    return (
        <Section title="👥 User Activity — Top 20" full>
            {loading ? <Spinner /> : option ? <ReactECharts option={option} style={{ height: 380 }} /> : <NoData />}
        </Section>
    );
};

export default UserActivityCard;
