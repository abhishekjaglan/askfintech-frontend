/**
 * Status Distribution by Period — multi-series line chart (status counts per
 * accounting period). Uses period_name/period_year_month rather than calendar
 * date: record_creation_date is a system processing timestamp (almost every row
 * lands on the same handful of days), while period is the meaningful temporal
 * dimension for this dataset and can span 100+ distinct periods, hence the
 * zoom slider.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchStatusTrends } from '../../services/revProAnalyticsApi';
import type { RevProFilters, RevProTrendRow } from '../../services/revProAnalyticsApi';
import { Section, Spinner, NoData, getStatusColor, sortStatuses, fmtNum, fmtPeriod } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';
import type { EChartsTooltipParam } from '../atr/echartsTypes';

interface Props {
    filters: RevProFilters;
}

const StatusTrendsCard: React.FC<Props> = ({ filters }) => {
    const [data, setData] = useState<RevProTrendRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchStatusTrends(filters)
            .then((d) => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters]);

    const { periods, series } = useMemo(() => {
        const periodSet = new Map<number, string>();
        const statusSet = new Set<string>();
        const lookup = new Map<string, number>();
        for (const row of data) {
            periodSet.set(row.period_year_month, row.period_name);
            statusSet.add(row.status);
            lookup.set(`${row.period_year_month}|${row.status}`, row.count);
        }
        const periods = [...periodSet.keys()].sort((a, b) => a - b);
        const statuses = sortStatuses([...statusSet]);
        const series = statuses.map((status) => ({
            name: status,
            type: 'line' as const,
            smooth: true,
            symbol: 'circle' as const,
            symbolSize: 5,
            showSymbol: periods.length <= 30,
            lineStyle: { width: 2.5 },
            areaStyle: { opacity: 0.06 },
            data: periods.map((p) => lookup.get(`${p}|${status}`) ?? 0),
            itemStyle: { color: getStatusColor(status) },
            emphasis: { focus: 'series' as const },
        }));
        return { periods, series };
    }, [data]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const periodLabels = periods.map((p) => fmtPeriod(p));
        // Default zoom to the most recent ~24 periods (2 years) when there are many,
        // but leave the full range one slider-drag away.
        const defaultStart = periods.length > 24 ? Math.max(0, 100 - (24 / periods.length) * 100) : 0;
        return {
            tooltip: {
                trigger: 'axis' as const,
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 12 },
                formatter: (params: EChartsTooltipParam[]) => {
                    const period = params[0]?.axisValueLabel ?? '';
                    let content = `<strong>${period}</strong><br/>`;
                    for (const p of params) content += `${p.marker} ${p.seriesName}: ${fmtNum(p.value as number)}<br/>`;
                    return content;
                },
            },
            legend: { top: 0, textStyle: { fontSize: 11 } },
            grid: { left: 56, right: 24, top: 40, bottom: 68, containLabel: true },
            xAxis: {
                type: 'category' as const,
                data: periodLabels,
                axisLabel: { fontSize: 10, rotate: 45, align: 'right' as const },
            },
            yAxis: { type: 'value' as const, splitLine: { lineStyle: { type: 'dashed' as const, color: '#eef2f7' } } },
            dataZoom: [
                { type: 'inside' as const, start: defaultStart, end: 100 },
                { type: 'slider' as const, start: defaultStart, end: 100, height: 18, bottom: 8 },
            ],
            series,
        };
    }, [data, periods, series]);

    const handleExportCSV = () => {
        exportToCSV(data, 'status_distribution_by_period', [
            { key: 'period_name', header: 'Period' },
            { key: 'status', header: 'Status' },
            { key: 'count', header: 'Count' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) await exportToPDF(chartRef.current, 'status_distribution_by_period', { title: 'Status Distribution by Period', orientation: 'landscape' });
    };

    return (
        <Section
            title="Status Distribution by Period"
            subtitle={periods.length > 24 ? `${periods.length} periods \u2014 drag the slider below the chart to see older periods` : undefined}
            full
            headerRight={<CardExportMenu onExportCSV={handleExportCSV} onExportPDF={handleExportPDF} disabled={loading || !data.length} />}
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts option={option} style={{ height: 400 }} />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default StatusTrendsCard;

