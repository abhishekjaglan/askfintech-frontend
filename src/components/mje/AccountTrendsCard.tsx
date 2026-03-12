/**
 * Account Trends — stacked area chart (top 5 accounts by USD volume).
 * X-axis shows date only (no time).
 */
import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchAccountTrends, type MJEFilters, type AccountTrendRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, fmtUSD, fmtDate, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    groupBy: 'day' | 'week' | 'month';
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const AccountTrendsCard: React.FC<Props> = ({ filters, groupBy, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<AccountTrendRow[]>([]);
    const [loading, setLoading] = useState(true);
    const top5Ref = useRef<string[]>([]);
    const chartRef = useRef<HTMLDivElement>(null);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchAccountTrends(filters, groupBy, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, groupBy, localGranularity]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.seriesName) {
            // seriesName might be truncated, find full account name
            const fullAccount = top5Ref.current.find(a => 
                a === params.seriesName || a.startsWith(params.seriesName.replace('…', ''))
            );
            onDrilldown('account', fullAccount || params.seriesName);
        }
    }, [onDrilldown]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const accountTotals: Record<string, number> = {};
        data.forEach(r => { accountTotals[r.account] = (accountTotals[r.account] || 0) + Number(r.usd_volume); });
        const top5 = Object.entries(accountTotals).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e[0]);
        top5Ref.current = top5;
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

    const handleExportCSV = useCallback(() => {
        if (!data.length) return;
        exportToCSV(data, 'account_trends', [
            { key: 'account', header: 'Account' },
            { key: 'period', header: 'Period' },
            { key: 'usd_volume', header: 'USD Volume' },
        ]);
    }, [data]);

    const handleExportPDF = useCallback(async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'account_trends', {
                title: 'Account Trends — Top 5 by USD Volume',
                orientation: 'landscape',
            });
        }
    }, []);

    return (
        <Section
            title="Account Trends — Top 5 by USD Volume"
            full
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
                        style={{ height: 380, cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default AccountTrendsCard;
