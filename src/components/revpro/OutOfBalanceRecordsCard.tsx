/**
 * Out-of-Balance Records — horizontal bar chart of RECORD COUNTS (not amounts)
 * where RevPro and GL amounts don't match (balance_variance <> 0), by region.
 * Complements BalanceVarianceByRegionCard (which shows the USD amount of the
 * variance) with a pure count view that has no FX-conversion dependency.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchBalanceVarianceByRegion } from '../../services/revProAnalyticsApi';
import type { RevProFilters, RevProBalanceVarianceRow } from '../../services/revProAnalyticsApi';
import { Section, Spinner, NoData, fmtNum, PALETTE_VIVID } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';
import type { EChartsTooltipParam } from '../atr/echartsTypes';

interface Props {
    filters: RevProFilters;
    onDrilldown?: (region: string) => void;
}

const OutOfBalanceRecordsCard: React.FC<Props> = ({ filters, onDrilldown }) => {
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

    const sorted = useMemo(() => [...data].sort((a, b) => a.variance_count - b.variance_count), [data]);

    const option = useMemo(() => {
        if (!sorted.length) return null;
        return {
            tooltip: {
                trigger: 'axis' as const,
                axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 12 },
                formatter: (params: EChartsTooltipParam[]) => {
                    const p = params[0];
                    return `<strong>${p?.axisValueLabel}</strong><br/>${p?.marker} Out-of-Balance Records: ${fmtNum(p?.value as number)}`;
                },
            },
            grid: { left: 110, right: 32, top: 16, bottom: 16, containLabel: true },
            xAxis: { type: 'value' as const, splitLine: { lineStyle: { type: 'dashed' as const, color: '#eef2f7' } } },
            yAxis: {
                type: 'category' as const,
                data: sorted.map((r) => r.region),
                axisLabel: { align: 'left' as const, margin: 100, fontSize: 11, color: '#475569' },
                axisTick: { show: false },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => ({
                    value: r.variance_count,
                    itemStyle: { color: PALETTE_VIVID[(i + 3) % PALETTE_VIVID.length], borderRadius: [0, 6, 6, 0] as [number, number, number, number] },
                })),
                barMaxWidth: 24,
            }],
        };
    }, [sorted]);

    const handleChartClick = (params: { name?: string }) => {
        if (onDrilldown && params.name) onDrilldown(params.name);
    };

    const handleExportCSV = () => {
        exportToCSV(data, 'out_of_balance_records', [
            { key: 'region', header: 'Region' },
            { key: 'variance_count', header: 'Out-of-Balance Count' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) await exportToPDF(chartRef.current, 'out_of_balance_records', { title: 'Out-of-Balance Records', orientation: 'portrait' });
    };

    return (
        <Section
            title="Out-of-Balance Records"
            subtitle="Record count by region where RevPro and GL amounts don't match (balance_variance \u2260 0)"
            headerRight={<CardExportMenu onExportCSV={handleExportCSV} onExportPDF={handleExportPDF} disabled={loading || !data.length} />}
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts
                        option={option}
                        style={{ height: Math.max(280, sorted.length * 42 + 60), cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default OutOfBalanceRecordsCard;
