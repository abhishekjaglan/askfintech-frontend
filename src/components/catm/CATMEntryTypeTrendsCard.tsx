/**
 * CATM Entry Type Trends — stacked bar chart showing journal distribution
 * by account type (Actuals, Budget, etc.) over accounting periods.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import {
    fetchCATMEntryTypeTrends,
    type CATMFilters,
    type CATMEntryTypeTrendRow,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, CATM_PALETTE, fmtPeriod, GranularityToggle } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
}

const CATMEntryTypeTrendsCard: React.FC<Props> = ({ filters, granularity: defaultGranularity }) => {
    const [data, setData] = useState<CATMEntryTypeTrendRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchCATMEntryTypeTrends(filters, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const option = useMemo(() => {
        if (!data.length) return null;

        const periods = [...new Set(data.map(r => r.period))].sort((a, b) => a - b);
        const types = [...new Set(data.map(r => r.entry_type))];

        const series = types.map((type, i) => {
            const typeRows = data.filter(r => r.entry_type === type);
            const periodMap = new Map(typeRows.map(r => [r.period, r.journal_count]));
            return {
                name: type,
                type: 'bar' as const,
                stack: 'total',
                data: periods.map(p => periodMap.get(p) ?? 0),
                itemStyle: {
                    color: CATM_PALETTE[i % CATM_PALETTE.length],
                    borderRadius: i === types.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0],
                },
                emphasis: { focus: 'series' as const },
            };
        });

        return {
            tooltip: {
                trigger: 'axis' as const,
                axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 12 },
            },
            legend: {
                bottom: 0,
                type: 'scroll' as const,
                textStyle: { fontSize: 11, color: '#475569' },
            },
            grid: { left: 60, right: 30, top: 20, bottom: 50 },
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

    const handleExportCSV = () => {
        exportToCSV(data, 'catm_entry_type_trends', [
            { key: 'period', header: 'Period' },
            { key: 'entry_type', header: 'Entry Type' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'accounted_dr', header: 'Accounted Debits' },
            { key: 'accounted_cr', header: 'Accounted Credits' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'catm_entry_type_trends', {
                title: 'CATM Entry Type Trends',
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
                    style={{ height: 350 }}
                    opts={{ renderer: 'canvas' }}
                />
            </div>
        );
    };

    return (
        <CATMSection
            title="Entry Type Trends"
            subtitle="Journal distribution by account type over time"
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

export default CATMEntryTypeTrendsCard;
