/**
 * Status Distribution — donut chart of record counts per STATUS.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchStatusDistribution } from '../../services/revProAnalyticsApi';
import type { RevProFilters, RevProStatusRow } from '../../services/revProAnalyticsApi';
import { Section, Spinner, NoData, getStatusColor } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: RevProFilters;
    onDrilldown?: (status: string) => void;
}

const StatusDistributionDonutCard: React.FC<Props> = ({ filters, onDrilldown }) => {
    const [data, setData] = useState<RevProStatusRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchStatusDistribution(filters)
            .then((d) => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters]);

    const handleChartClick = (params: { name?: string }) => {
        if (onDrilldown && params.name) onDrilldown(params.name);
    };

    const option = useMemo(() => {
        if (!data.length) return null;
        const total = data.reduce((sum, r) => sum + r.count, 0);
        return {
            tooltip: {
                trigger: 'item' as const,
                formatter: '{b}: {c} ({d}%)',
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 13 },
            },
            legend: {
                show: true,
                bottom: 0,
                itemWidth: 12,
                itemHeight: 12,
                itemGap: 16,
                textStyle: { fontSize: 12, color: '#475569' },
            },
            series: [{
                type: 'pie' as const,
                radius: ['50%', '72%'],
                center: ['50%', '44%'],
                avoidLabelOverlap: true,
                minAngle: 8,
                itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 3 },
                label: {
                    show: true,
                    fontSize: 12,
                    fontWeight: 600 as const,
                    color: '#1e293b',
                    formatter: (p: { percent?: number }) => `${p.percent}%`,
                    position: 'outside' as const,
                },
                labelLine: { length: 14, length2: 10, smooth: true },
                emphasis: { label: { show: true, fontSize: 15, fontWeight: 'bold' as const }, scaleSize: 8 },
                data: data.map((r) => ({ name: r.status, value: r.count, itemStyle: { color: getStatusColor(r.status) } })),
            }],
            graphic: [{
                type: 'text' as const,
                left: 'center' as const,
                top: '38%',
                style: {
                    text: total.toLocaleString(),
                    fontSize: 22,
                    fontWeight: 800 as const,
                    fill: '#111827',
                    textAlign: 'center' as const,
                },
            }, {
                type: 'text' as const,
                left: 'center' as const,
                top: '46%',
                style: {
                    text: 'total',
                    fontSize: 11,
                    fill: '#94a3b8',
                    textAlign: 'center' as const,
                },
            }],
        };
    }, [data]);

    const handleExportCSV = () => {
        exportToCSV(data, 'status_distribution', [
            { key: 'status', header: 'Status' },
            { key: 'count', header: 'Count' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'status_distribution', { title: 'Status Distribution', orientation: 'portrait' });
        }
    };

    return (
        <Section
            title="Status Distribution"
            headerRight={<CardExportMenu onExportCSV={handleExportCSV} onExportPDF={handleExportPDF} disabled={loading || !data.length} />}
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts
                        option={option}
                        style={{ height: 340, cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default StatusDistributionDonutCard;
