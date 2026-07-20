/**
 * Balance Variance by Region — highlights records where RevPro and GL amounts don't
 * reconcile (balance_variance <> 0), summed (USD-converted) and counted by region.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchBalanceVarianceByRegion } from '../../services/revProAnalyticsApi';
import type { RevProFilters, RevProBalanceVarianceRow } from '../../services/revProAnalyticsApi';
import { Section, Spinner, NoData, fmtUSD, fmtNum } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';
import type { EChartsTooltipParam } from '../atr/echartsTypes';

interface Props {
    filters: RevProFilters;
    onDrilldown?: (region: string) => void;
}

const BalanceVarianceByRegionCard: React.FC<Props> = ({ filters, onDrilldown }) => {
    const [data, setData] = useState<RevProBalanceVarianceRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchBalanceVarianceByRegion(filters)
            .then((d) => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const sorted = [...data].sort((a, b) => a.variance_amount_usd - b.variance_amount_usd);
        return {
            tooltip: {
                trigger: 'axis' as const,
                axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 12 },
                formatter: (params: EChartsTooltipParam[]) => {
                    const p = params[0];
                    const row = sorted.find((r) => r.region === p?.axisValueLabel);
                    return `<strong>${p?.axisValueLabel}</strong><br/>${p?.marker} Variance Amount: ${fmtUSD(p?.value as number)}<br/>Records: ${fmtNum(row?.variance_count ?? 0)}`;
                },
            },
            grid: { left: 110, right: 32, top: 16, bottom: 16, containLabel: true },
            xAxis: { type: 'value' as const, axisLabel: { formatter: (v: number) => fmtUSD(v) }, splitLine: { lineStyle: { type: 'dashed' as const, color: '#eef2f7' } } },
            yAxis: {
                type: 'category' as const,
                data: sorted.map((r) => r.region),
                axisLabel: { align: 'left' as const, margin: 100, fontSize: 11, color: '#475569' },
                axisTick: { show: false },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r) => r.variance_amount_usd),
                itemStyle: { color: '#dc2626', borderRadius: [0, 6, 6, 0] as [number, number, number, number] },
                barMaxWidth: 24,
            }],
        };
    }, [data]);

    const handleChartClick = (params: { name?: string }) => {
        if (onDrilldown && params.name) onDrilldown(params.name);
    };

    const handleExportCSV = () => {
        exportToCSV(data, 'balance_variance_by_region', [
            { key: 'region', header: 'Region' },
            { key: 'variance_count', header: 'Out-of-Balance Count' },
            { key: 'variance_amount_usd', header: 'Out-of-Balance Amount (USD)' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) await exportToPDF(chartRef.current, 'balance_variance_by_region', { title: 'Balance Variance by Region', orientation: 'portrait' });
    };

    return (
        <Section
            title="Out-of-Balance Amount by Region (USD)"
            subtitle="Variance between RevPro and GL amounts \u2014 periods without an available FX rate are excluded from these totals"
            headerRight={<CardExportMenu onExportCSV={handleExportCSV} onExportPDF={handleExportPDF} disabled={loading || !data.length} />}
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

export default BalanceVarianceByRegionCard;
