/**
 * User × Company Trend — multi-series line chart.
 * X-axis shows date only (no time).
 */
import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchUserCompanyTrend, type MJEFilters, type UserCompanyTrendRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, fmtDate } from './shared';

interface Props { filters: MJEFilters; groupBy: 'day' | 'week' | 'month'; granularity: Granularity; }

const UserCompanyTrendCard: React.FC<Props> = ({ filters, groupBy, granularity }) => {
    const [data, setData] = useState<UserCompanyTrendRow[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchUserCompanyTrend(filters, groupBy, 10, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, groupBy, granularity]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const combos = [...new Set(data.map(r => `${r.user_id} — ${r.company_name}`))];
        const periods = [...new Set(data.map(r => fmtDate(r.period)))].sort();
        return {
            tooltip: { trigger: 'axis' as const, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: combos.slice(0, 10).map(c => c.length > 40 ? c.slice(0, 40) + '…' : c), bottom: 0, type: 'scroll' as const, textStyle: { fontSize: 11, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 90 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 12, color: '#475569', fontWeight: 700 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: combos.slice(0, 10).map((combo, i) => {
                const [uid, cname] = combo.split(' — ');
                return {
                    name: combo.length > 40 ? combo.slice(0, 40) + '…' : combo,
                    type: 'line' as const, smooth: true, symbol: 'circle', symbolSize: 7,
                    lineStyle: { width: 2.5 },
                    data: periods.map(p => {
                        const row = data.find(r => fmtDate(r.period) === p && r.user_id === uid && r.company_name === cname);
                        return row ? row.entry_count : 0;
                    }),
                    itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] },
                };
            }),
        };
    }, [data]);

    return (
        <Section title="🔗 Top User × Company Combinations Over Time" subtitle="Trend analysis of the most active user-company pairs — useful for detecting concentration risk" full>
            {loading ? <Spinner /> : option ? <ReactECharts option={option} style={{ height: 400 }} /> : <NoData />}
        </Section>
    );
};

export default UserCompanyTrendCard;
