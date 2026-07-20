/**
 * CATM User Trends — multi-line chart showing top N users' journal activity
 * over accounting periods, with employee names from employee_hierarchy.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import {
    fetchCATMUserTrends,
    type CATMFilters,
    type CATMUserTrendRow,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, CATM_PALETTE, fmtPeriod, GranularityToggle } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string) => void;
}

const CATMUserTrendsCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<CATMUserTrendRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchCATMUserTrends(filters, 10, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const option = useMemo(() => {
        if (!data.length) return null;

        // Build display names and group by user
        const userDisplayNames: Record<string, string> = {};
        data.forEach(r => {
            if (!userDisplayNames[r.user_id]) {
                userDisplayNames[r.user_id] = r.employee_name || r.user_id;
            }
        });

        // Get unique sorted periods
        const periods = [...new Set(data.map(r => r.period))].sort((a, b) => a - b);
        const users = Object.keys(userDisplayNames);

        // Build series per user
        const series = users.map((userId, i) => {
            const userRows = data.filter(r => r.user_id === userId);
            const periodMap = new Map(userRows.map(r => [r.period, r.journal_count]));
            return {
                name: userDisplayNames[userId],
                type: 'line' as const,
                smooth: true,
                symbol: 'circle',
                symbolSize: 6,
                lineStyle: { width: 2.5 },
                itemStyle: { color: CATM_PALETTE[i % CATM_PALETTE.length] },
                emphasis: { focus: 'series' as const, lineStyle: { width: 4 } },
                data: periods.map(p => periodMap.get(p) ?? 0),
            };
        });

        return {
            tooltip: {
                trigger: 'axis' as const,
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 12 },
            },
            legend: {
                bottom: 0,
                type: 'scroll' as const,
                textStyle: { fontSize: 11, color: '#475569' },
            },
            grid: { left: 60, right: 30, top: 20, bottom: 60 },
            xAxis: {
                type: 'category' as const,
                data: periods.map(p => fmtPeriod(p)),
                axisLabel: { fontSize: 11, color: '#475569', rotate: 30 },
                axisLine: { lineStyle: { color: '#e5e7eb' } },
            },
            yAxis: {
                type: 'value' as const,
                name: 'Journals',
                nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 },
                axisLabel: { color: '#475569', fontSize: 11 },
                splitLine: { lineStyle: { color: '#f1f5f9' } },
            },
            series,
        };
    }, [data]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.seriesName) {
            // Find user_id from display name
            const entry = data.find(r => (r.employee_name || r.user_id) === params.seriesName);
            if (entry) {
                onDrilldown('createdBy', entry.user_id);
            }
        }
    }, [onDrilldown, data]);

    const handleExportCSV = () => {
        exportToCSV(data, 'catm_user_activity_trends', [
            { key: 'period', header: 'Period' },
            { key: 'user_id', header: 'User ID' },
            { key: 'employee_name', header: 'Employee Name' },
            { key: 'hr_department', header: 'HR Department' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'accounted_dr', header: 'Accounted Debits' },
            { key: 'accounted_cr', header: 'Accounted Credits' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'catm_user_activity_trends', {
                title: 'CATM User Activity Trends',
                orientation: 'landscape',
            });
        }
    };

    const renderContent = () => {
        if (loading) return <Spinner />;
        if (!data.length || !option) return <NoData />;

        return (
            <div ref={chartRef}>
                <ReactECharts
                    option={option}
                    style={{ height: 380 }}
                    opts={{ renderer: 'canvas' }}
                    onEvents={{ click: handleChartClick }}
                />
            </div>
        );
    };

    return (
        <CATMSection
            title="User Activity Trends"
            subtitle="Top 10 users' journal activity across periods"
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <GranularityToggle value={localGranularity} onChange={setLocalGranularity} />
                    <CardExportMenu
                        onExportCSV={handleExportCSV}
                        onExportPDF={handleExportPDF}
                        disabled={loading || !data.length}
                    />
                </div>
            }
        >
            {renderContent()}
        </CATMSection>
    );
};

export default CATMUserTrendsCard;
