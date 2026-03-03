/**
 * Top Accounts — horizontal bar chart with count/dollar value toggle
 * and account hierarchy level selector (3, 4, 5).
 * "By Volume" button renamed to "Dollar Value".
 */
import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchTopAccounts, type MJEFilters, type TopAccountRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT, fmtUSD, fmtNum, pillStyle, pillActive } from './shared';

interface Props { filters: MJEFilters; granularity: Granularity; }

type AcctLevel = 3 | 4 | 5;

const LEVEL_LABELS: Record<AcctLevel, string> = {
    3: 'Level 3',
    4: 'Level 4',
    5: 'Level 5',
};

const TopAccountsCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<TopAccountRow[]>([]);
    const [metric, setMetric] = useState<'count' | 'volume'>('count');
    const [acctLevel, setAcctLevel] = useState<AcctLevel>(4);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchTopAccounts(filters, 20, metric, granularity, acctLevel)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, metric, granularity, acctLevel]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const sorted = [...data].reverse();
        const valKey = metric === 'volume' ? 'usd_volume' : 'entry_count';
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            grid: { left: 220, right: 60, top: 10, bottom: 20 },
            xAxis: {
                type: 'value' as const,
                name: metric === 'volume' ? 'USD Volume' : 'Journal Entries',
                nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 },
                axisLabel: {
                    color: '#475569', fontSize: 12,
                    formatter: (v: number) => {
                        if (metric === 'volume') {
                            if (Math.abs(v) >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(1)}B`;
                            if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
                            if (Math.abs(v) >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
                            return `$${v}`;
                        }
                        if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
                        if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
                        return String(v);
                    },
                },
                splitLine: { lineStyle: { color: '#f1f5f9' } },
            },
            yAxis: {
                type: 'category' as const,
                data: sorted.map(r => r.account?.length > 30 ? r.account.slice(0, 30) + '…' : r.account),
                axisLabel: { fontSize: 12, color: '#334155', fontWeight: 500 as const },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => ({
                    value: Number(r[valKey]),
                    itemStyle: {
                        color: { type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] }, { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] }] },
                        borderRadius: [0, 4, 4, 0],
                    },
                })),
                barMaxWidth: 22,
                label: { show: true, position: 'right' as const, formatter: (p: any) => metric === 'volume' ? fmtUSD(p.value) : fmtNum(p.value), fontSize: 11, color: '#475569' },
            }],
        };
    }, [data, metric]);

    return (
        <Section title={`Top Accounts by ${metric === 'volume' ? 'Dollar Value' : 'Entry Count'}`} subtitle={`Account ${LEVEL_LABELS[acctLevel]} hierarchy`} full>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 10, flexWrap: 'wrap' }}>
                <div>
                    <button onClick={() => setMetric('count')} style={{ ...pillStyle, ...(metric === 'count' ? pillActive : {}) }}>By Count</button>
                    <button onClick={() => setMetric('volume')} style={{ ...pillStyle, ...(metric === 'volume' ? pillActive : {}) }}>Dollar Value</button>
                </div>
                <div style={{ width: 1, height: 20, background: '#e5e7eb' }} />
                <div>
                    {([3, 4, 5] as AcctLevel[]).map(lvl => (
                        <button key={lvl} onClick={() => setAcctLevel(lvl)} style={{ ...pillStyle, ...(acctLevel === lvl ? pillActive : {}) }}>
                            {LEVEL_LABELS[lvl]}
                        </button>
                    ))}
                </div>
            </div>
            {loading ? <Spinner /> : option ? <ReactECharts option={option} style={{ height: 400 }} /> : <NoData />}
        </Section>
    );
};

export default TopAccountsCard;
