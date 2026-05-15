/**
 * Top Accounts — horizontal bar chart with count/dollar value toggle
 * and account hierarchy level selector (3, 4, 5).
 * "By Volume" button renamed to "Dollar Value".
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchTopAccounts, type MJEFilters, type TopAccountRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT, fmtUSD, fmtNum, GranularityToggle, FilterToggle, FilterSeparator } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

type AcctLevel = 3 | 4 | 5;
type Metric = 'count' | 'volume';

const LEVEL_LABELS: Record<AcctLevel, string> = {
    3: 'Level 3',
    4: 'Level 4',
    5: 'Level 5',
};

const TopAccountsCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<TopAccountRow[]>([]);
    const [metric, setMetric] = useState<Metric>('count');
    const [acctLevel, setAcctLevel] = useState<AcctLevel>(4);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    // Sync with parent granularity when it changes
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchTopAccounts(filters, 20, metric, localGranularity, acctLevel)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, metric, localGranularity, acctLevel]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const sorted = [...data].reverse();
        const valKey = metric === 'volume' ? 'usd_volume' : 'journal_count';
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            grid: { left: 220, right: 60, top: 10, bottom: 20 },
            xAxis: {
                type: 'value' as const,
                name: metric === 'volume' ? 'USD Volume' : 'Journals',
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
                    name: r.account, // Store full account name for click handler
                    itemStyle: {
                        color: { type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] }, { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] }] },
                        borderRadius: [0, 4, 4, 0],
                    },
                    cursor: onDrilldown ? 'pointer' : 'default',
                })),
                barMaxWidth: 22,
                label: { show: true, position: 'right' as const, formatter: (p: any) => metric === 'volume' ? fmtUSD(p.value) : fmtNum(p.value), fontSize: 11, color: '#475569' },
            }],
        };
    }, [data, metric, onDrilldown]);

    // Chart click handler for drill-down
    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.data?.name) {
            onDrilldown('account', params.data.name);
        }
    }, [onDrilldown]);

    const chartEvents = useMemo(() => 
        onDrilldown ? { click: handleChartClick } : undefined, 
        [onDrilldown, handleChartClick]
    );

    const handleExportCSV = () => {
        exportToCSV(data, `top_accounts_level${acctLevel}_by_${metric}`, [
            { key: 'account', header: 'Account' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
            { key: 'total_debits', header: 'Total Debits' },
            { key: 'total_credits', header: 'Total Credits' },
            { key: 'unique_users', header: 'Unique Users' },
            { key: 'unique_regions', header: 'Unique Regions' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, `top_accounts_level${acctLevel}_by_${metric}`, {
                title: `Top Accounts by ${metric === 'volume' ? 'Dollar Value' : 'Journal Count'} - ${LEVEL_LABELS[acctLevel]}`,
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section 
            title={`Top Accounts by ${metric === 'volume' ? 'Dollar Value' : 'Journal Count'}`} 
            subtitle={`Account ${LEVEL_LABELS[acctLevel]} hierarchy. Click a bar to drill down.`} 
            full
            headerRight={
                <div className="flex items-center gap-3">
                    <FilterToggle<Metric>
                        value={metric}
                        onChange={setMetric}
                        options={[
                            { value: 'count', label: 'By Count', activeColor: 'bg-indigo-600 text-white' },
                            { value: 'volume', label: 'Dollar Value', activeColor: 'bg-emerald-600 text-white' },
                        ]}
                    />
                    <FilterToggle<AcctLevel>
                        value={acctLevel}
                        onChange={setAcctLevel}
                        options={([
                            3,
                            4,
                            5,
                        ] as AcctLevel[]).map((lvl) => ({
                            value: lvl,
                            label: LEVEL_LABELS[lvl],
                            activeColor: 'bg-blue-600 text-white',
                        }))}
                    />
                    <FilterSeparator />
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
                    <ReactECharts option={option} style={{ height: 400 }} onEvents={chartEvents} />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default TopAccountsCard;
