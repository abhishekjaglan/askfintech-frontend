/**
 * Status by Region — stacked horizontal bar chart (region x status counts).
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchStatusByRegion } from '../../services/revProAnalyticsApi';
import type { RevProFilters, RevProStatusByRegionRow } from '../../services/revProAnalyticsApi';
import { Section, Spinner, NoData, getStatusColor, sortStatuses, fmtNum } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';
import type { EChartsTooltipParam } from '../atr/echartsTypes';

interface Props {
    filters: RevProFilters;
    onDrilldown?: (region: string, status: string) => void;
}

const StatusByRegionCard: React.FC<Props> = ({ filters, onDrilldown }) => {
    const [data, setData] = useState<RevProStatusByRegionRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchStatusByRegion(filters)
            .then((d) => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters]);

    const { regions, statuses, agg } = useMemo(() => {
        const aggMap = new Map<string, Record<string, number>>();
        const statusSet = new Set<string>();
        for (const row of data) {
            statusSet.add(row.status);
            if (!aggMap.has(row.region)) aggMap.set(row.region, {});
            aggMap.get(row.region)![row.status] = row.count;
        }
        return { regions: [...aggMap.keys()], statuses: sortStatuses([...statusSet]), agg: aggMap };
    }, [data]);

    const option = useMemo(() => {
        if (!data.length) return null;
        return {
            tooltip: {
                trigger: 'axis' as const,
                axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 12 },
                formatter: (params: EChartsTooltipParam[]) => {
                    const region = params[0]?.axisValueLabel ?? '';
                    let content = `<strong>${region}</strong><br/>`;
                    for (const p of params) {
                        content += `${p.marker} ${p.seriesName}: ${fmtNum(p.value as number)}<br/>`;
                    }
                    return content;
                },
            },
            legend: { bottom: 0, textStyle: { fontSize: 11 } },
            grid: { left: 110, right: 32, top: 16, bottom: 40, containLabel: true },
            xAxis: { type: 'value' as const, splitLine: { lineStyle: { type: 'dashed' as const, color: '#eef2f7' } } },
            yAxis: {
                type: 'category' as const,
                data: regions,
                axisLabel: { align: 'left' as const, margin: 100, fontSize: 11, color: '#475569' },
                axisTick: { show: false },
            },
            series: statuses.map((status) => ({
                name: status,
                type: 'bar' as const,
                stack: 'total',
                data: regions.map((r) => agg.get(r)?.[status] ?? 0),
                itemStyle: { color: getStatusColor(status) },
                emphasis: { focus: 'series' as const },
                barMaxWidth: 28,
            })),
        };
    }, [data, regions, statuses, agg]);

    const handleChartClick = (params: { name?: string; seriesName?: string }) => {
        if (onDrilldown && params.name && params.seriesName) onDrilldown(params.name, params.seriesName);
    };

    const handleExportCSV = () => {
        exportToCSV(data, 'status_by_region', [
            { key: 'region', header: 'Region' },
            { key: 'status', header: 'Status' },
            { key: 'count', header: 'Count' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) await exportToPDF(chartRef.current, 'status_by_region', { title: 'Status by Region', orientation: 'landscape' });
    };

    return (
        <Section
            title="Status by Region"
            headerRight={<CardExportMenu onExportCSV={handleExportCSV} onExportPDF={handleExportPDF} disabled={loading || !data.length} />}
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts
                        option={option}
                        style={{ height: Math.max(280, regions.length * 42 + 80), cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default StatusByRegionCard;
