/**
 * CATM Ledger Trends — multi-line chart showing journal activity
 * per ledger over accounting periods.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import {
    fetchCATMLedgerTrends,
    type CATMFilters,
    type CATMLedgerTrendRow,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, CATM_PALETTE, fmtPeriod, GranularityToggle } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
}

const CATMLedgerTrendsCard: React.FC<Props> = ({ filters, granularity: defaultGranularity }) => {
    const [data, setData] = useState<CATMLedgerTrendRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchCATMLedgerTrends(filters, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const option = useMemo(() => {
        if (!data.length) return null;

        const periods = [...new Set(data.map(r => r.period))].sort((a, b) => a - b);
        const ledgers = [...new Set(data.map(r => r.ledger_name))];

        const series = ledgers.map((ledger, i) => {
            const rows = data.filter(r => r.ledger_name === ledger);
            const periodMap = new Map(rows.map(r => [r.period, r.journal_count]));
            return {
                name: ledger,
                type: 'line' as const,
                smooth: true,
                symbol: 'circle',
                symbolSize: 5,
                lineStyle: { width: 2 },
                itemStyle: { color: CATM_PALETTE[i % CATM_PALETTE.length] },
                areaStyle: { opacity: 0.08 },
                emphasis: { focus: 'series' as const, lineStyle: { width: 3.5 } },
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
            grid: { left: 60, right: 30, top: 20, bottom: 55 },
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
        exportToCSV(data, 'catm_ledger_trends', [
            { key: 'period', header: 'Period' },
            { key: 'ledger_name', header: 'Ledger Name' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'accounted_dr', header: 'Accounted Debits' },
            { key: 'accounted_cr', header: 'Accounted Credits' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'catm_ledger_trends', {
                title: 'CATM Ledger Trends',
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
            title="Ledger Trends"
            subtitle="Journal activity per ledger across periods"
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

export default CATMLedgerTrendsCard;
