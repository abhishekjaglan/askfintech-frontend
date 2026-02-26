/**
 * Account Trends — stacked area chart (top 5 accounts by USD volume).
 * X-axis shows date only (no time).
 */
import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchAccountTrends, type MJEFilters, type AccountTrendRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, fmtUSD, fmtDate } from './shared';

interface Props { filters: MJEFilters; groupBy: 'day' | 'week' | 'month'; granularity: Granularity; }

const AccountTrendsCard: React.FC<Props> = ({ filters, groupBy, granularity }) => {
    const [data, setData] = useState<AccountTrendRow[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchAccountTrends(filters, groupBy, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, groupBy, granularity]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const accountTotals: Record<string, number> = {};
        data.forEach(r => { accountTotals[r.account] = (accountTotals[r.account] || 0) + Number(r.usd_volume); });
        const top5 = Object.entries(accountTotals).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e[0]);
        const periods = [...new Set(data.map(r => fmtDate(r.period)))].sort();
        return {
            tooltip: { trigger: 'axis' as const, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: top5.map(a => a.length > 30 ? a.slice(0, 30) + '…' : a), bottom: 0, textStyle: { fontSize: 11, color: '#475569', fontWeight: 500 } },
            grid: { left: 80, right: 30, top: 20, bottom: 85 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 12, color: '#475569', fontWeight: 700 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'USD Volume', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { formatter: (v: number) => fmtUSD(v), color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            dataZoom: [{ type: 'inside' as const, start: 0, end: 100 }, { type: 'slider' as const, height: 20, bottom: 28, borderColor: '#e2e8f0', fillerColor: 'rgba(37,99,235,0.08)', handleStyle: { color: '#2563eb' } }],
            animationDuration: 800,
            series: top5.map((acct, i) => ({
                name: acct.length > 30 ? acct.slice(0, 30) + '…' : acct,
                type: 'line' as const, stack: 'vol', areaStyle: { opacity: 0.35 },
                smooth: true, symbol: 'circle', symbolSize: 6,
                data: periods.map(p => {
                    const row = data.find(r => fmtDate(r.period) === p && r.account === acct);
                    return row ? Number(row.usd_volume) : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] },
            })),
        };
    }, [data]);

    return (
        <Section title="💹 Account Trends — Top 5 by USD Volume" full>
            {loading ? <Spinner /> : option ? <ReactECharts option={option} style={{ height: 380 }} /> : <NoData />}
        </Section>
    );
};

export default AccountTrendsCard;
