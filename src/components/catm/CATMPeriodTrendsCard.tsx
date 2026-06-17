/**
 * CATM Period Trends Card — Line/Area chart showing journal activity over time.
 * Self-contained: fetches its own data from KPIs endpoint (byPeriod).
 */
import React, { useEffect, useRef, useState } from 'react';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
    fetchCATMKPIs,
    type CATMFilters,
    type CATMPeriodKPI,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, fmtNum, fmtUSD, fmtPeriod, pillStyle, pillActive } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
}

type ViewMode = 'journals' | 'amounts';

const CATMPeriodTrendsCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<CATMPeriodKPI[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<ViewMode>('journals');
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchCATMKPIs(filters, granularity)
            .then(d => { if (!cancelled) setData(d.byPeriod || []); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    // Prepare chart data sorted by period
    const chartData = [...data]
        .sort((a, b) => a.period - b.period)
        .map(row => ({
            period: row.period,
            periodLabel: fmtPeriod(row.period),
            journal_count: row.journal_count,
            accounted_dr: row.accounted_dr,
            accounted_cr: row.accounted_cr,
            unique_users: row.unique_users,
        }));

    const handleExportCSV = () => {
        exportToCSV(chartData, 'catm_period_trends', [
            { key: 'period', header: 'Period' },
            { key: 'periodLabel', header: 'Period Label' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'accounted_dr', header: 'Accounted Debits' },
            { key: 'accounted_cr', header: 'Accounted Credits' },
            { key: 'unique_users', header: 'Unique Users' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'catm_period_trends', {
                title: 'CATM Period Trends',
                orientation: 'landscape',
            });
        }
    };

    const renderContent = () => {
        if (loading) return <Spinner />;
        if (!data.length) return <NoData />;

        return (
            <div ref={chartRef} style={{ height: 350 }}>
                <ResponsiveContainer width="100%" height="100%">
                    {viewMode === 'journals' ? (
                        <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="catmJournalGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#059669" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="catmUsersGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis
                                dataKey="periodLabel"
                                tick={{ fontSize: 11 }}
                                tickLine={false}
                            />
                            <YAxis
                                yAxisId="left"
                                tick={{ fontSize: 11 }}
                                tickLine={false}
                                tickFormatter={v => fmtNum(v)}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                tick={{ fontSize: 11 }}
                                tickLine={false}
                                tickFormatter={v => fmtNum(v)}
                            />
                            <Tooltip
                                contentStyle={{
                                    background: 'rgba(255,255,255,0.96)',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: 8,
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                                }}
                                formatter={(value, name) => [
                                    fmtNum(Number(value)),
                                    name === 'journal_count' ? 'Journals' : 'Users',
                                ]}
                                labelFormatter={(label) => `Period: ${label}`}
                            />
                            <Legend />
                            <Area
                                yAxisId="left"
                                type="monotone"
                                dataKey="journal_count"
                                name="Journals"
                                stroke="#059669"
                                strokeWidth={2}
                                fill="url(#catmJournalGradient)"
                            />
                            <Area
                                yAxisId="right"
                                type="monotone"
                                dataKey="unique_users"
                                name="Unique Users"
                                stroke="#7c3aed"
                                strokeWidth={2}
                                fill="url(#catmUsersGradient)"
                            />
                        </AreaChart>
                    ) : (
                        <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="catmDebitGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="catmCreditGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#dc2626" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#dc2626" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis
                                dataKey="periodLabel"
                                tick={{ fontSize: 11 }}
                                tickLine={false}
                            />
                            <YAxis
                                tick={{ fontSize: 11 }}
                                tickLine={false}
                                tickFormatter={v => fmtUSD(v)}
                            />
                            <Tooltip
                                contentStyle={{
                                    background: 'rgba(255,255,255,0.96)',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: 8,
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                                }}
                                formatter={(value, name) => [
                                    fmtUSD(Number(value)),
                                    name === 'accounted_dr' ? 'Debits' : 'Credits',
                                ]}
                                labelFormatter={(label) => `Period: ${label}`}
                            />
                            <Legend />
                            <Area
                                type="monotone"
                                dataKey="accounted_dr"
                                name="Debits"
                                stroke="#0d9488"
                                strokeWidth={2}
                                fill="url(#catmDebitGradient)"
                            />
                            <Area
                                type="monotone"
                                dataKey="accounted_cr"
                                name="Credits"
                                stroke="#dc2626"
                                strokeWidth={2}
                                fill="url(#catmCreditGradient)"
                            />
                        </AreaChart>
                    )}
                </ResponsiveContainer>
            </div>
        );
    };

    return (
        <CATMSection
            title="Period Trends"
            subtitle="Journal activity over time by accounting period"
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                        <button
                            onClick={() => setViewMode('journals')}
                            style={{
                                ...pillStyle,
                                ...(viewMode === 'journals' ? { ...pillActive, background: '#059669', borderColor: '#059669' } : {}),
                            }}
                        >
                            Journals
                        </button>
                        <button
                            onClick={() => setViewMode('amounts')}
                            style={{
                                ...pillStyle,
                                ...(viewMode === 'amounts' ? { ...pillActive, background: '#0d9488', borderColor: '#0d9488' } : {}),
                            }}
                        >
                            Amounts
                        </button>
                    </div>
                    <CardExportMenu
                        onExportCSV={handleExportCSV}
                        onExportPDF={handleExportPDF}
                        disabled={loading || !chartData.length}
                    />
                </div>
            }
        >
            {renderContent()}
        </CATMSection>
    );
};

export default CATMPeriodTrendsCard;
