/**
 * Amount Breakdown — horizontal bar chart of USD-converted net RevPro-accounted
 * amount, toggle between grouping by Region or by Status (replaces the previous
 * separate AmountByRegionCard / AmountByStatusCard).
 *
 * IMPORTANT: atr_fx_rates (reused from ATR/CATM) currently only has FX coverage
 * for a small recent window of periods. Rows in periods without a matching rate
 * are correctly EXCLUDED from these USD sums (see RevProRepository.usdAmountExpr)
 * rather than silently assumed to be 1:1 — so this chart intentionally only
 * reflects the subset of data with real FX coverage. The subtitle below makes
 * that explicit.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchAmountByRegion, fetchAmountByStatus } from '../../services/revProAnalyticsApi';
import type { RevProFilters } from '../../services/revProAnalyticsApi';
import { Section, Spinner, NoData, fmtUSD, fmtNum, getStatusColor, PALETTE_VIVID } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';
import type { EChartsTooltipParam } from '../atr/echartsTypes';

type Dimension = 'region' | 'status';

interface Row {
    label: string;
    amount_usd: number;
    count: number;
}

interface Props {
    filters: RevProFilters;
    onDrilldown?: (dimension: Dimension, value: string) => void;
}

const AmountBreakdownCard: React.FC<Props> = ({ filters, onDrilldown }) => {
    const [dimension, setDimension] = useState<Dimension>('region');
    const [data, setData] = useState<Row[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        const fetcher = dimension === 'region'
            ? fetchAmountByRegion(filters).then((rows) => rows.map((r) => ({ label: r.region, amount_usd: r.amount_usd, count: r.count })))
            : fetchAmountByStatus(filters).then((rows) => rows.map((r) => ({ label: r.status, amount_usd: r.amount_usd, count: r.count })));
        fetcher
            .then((d) => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, dimension]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const sorted = [...data].sort((a, b) => a.amount_usd - b.amount_usd);
        return {
            tooltip: {
                trigger: 'axis' as const,
                axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 12 },
                formatter: (params: EChartsTooltipParam[]) => {
                    const p = params[0];
                    const row = sorted.find((r) => r.label === p?.axisValueLabel);
                    return `<strong>${p?.axisValueLabel}</strong><br/>${p?.marker} Amount: ${fmtUSD(p?.value as number)}<br/>Records: ${fmtNum(row?.count ?? 0)}`;
                },
            },
            grid: { left: 150, right: 32, top: 16, bottom: 16, containLabel: true },
            xAxis: { type: 'value' as const, axisLabel: { formatter: (v: number) => fmtUSD(v) }, splitLine: { lineStyle: { type: 'dashed' as const, color: '#eef2f7' } } },
            yAxis: {
                type: 'category' as const,
                data: sorted.map((r) => r.label),
                axisLabel: { align: 'left' as const, margin: 140, fontSize: 11, color: '#475569' },
                axisTick: { show: false },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => ({
                    value: r.amount_usd,
                    itemStyle: {
                        color: dimension === 'status' ? getStatusColor(r.label) : PALETTE_VIVID[i % PALETTE_VIVID.length],
                        borderRadius: [0, 6, 6, 0] as [number, number, number, number],
                    },
                })),
                barMaxWidth: 24,
            }],
        };
    }, [data, dimension]);

    const handleChartClick = (params: { name?: string }) => {
        if (onDrilldown && params.name) onDrilldown(dimension, params.name);
    };

    const handleExportCSV = () => {
        exportToCSV(data, `amount_by_${dimension}`, [
            { key: 'label', header: dimension === 'region' ? 'Region' : 'Status' },
            { key: 'amount_usd', header: 'Amount (USD)' },
            { key: 'count', header: 'Count' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) await exportToPDF(chartRef.current, `amount_by_${dimension}`, { title: `Amount by ${dimension === 'region' ? 'Region' : 'Status'}`, orientation: 'portrait' });
    };

    return (
        <Section
            title="Amount Breakdown (USD)"
            subtitle="Net RevPro-accounted amount, converted to USD via period FX rate — periods without an available FX rate are excluded from these totals"
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="inline-flex rounded-lg bg-gray-100 p-0.5">
                        {(['region', 'status'] as Dimension[]).map((d) => (
                            <button
                                key={d}
                                onClick={() => setDimension(d)}
                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize ${
                                    dimension === d ? 'bg-emerald-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                By {d}
                            </button>
                        ))}
                    </div>
                    <CardExportMenu onExportCSV={handleExportCSV} onExportPDF={handleExportPDF} disabled={loading || !data.length} />
                </div>
            }
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts
                        option={option}
                        style={{ height: Math.max(280, data.length * 42 + 60), cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default AmountBreakdownCard;
