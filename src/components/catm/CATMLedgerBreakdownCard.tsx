/**
 * CATM Ledger Breakdown Card — Treemap/Bar showing distribution by Ledger Name.
 * Self-contained: fetches its own data via the filter options (ledgerNames count).
 * Note: For actual ledger breakdown data, we'll need a dedicated endpoint.
 * For now, this uses source breakdown as a proxy for activity distribution.
 */
import React, { useEffect, useState } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
    PieChart, Pie,
} from 'recharts';
import {
    fetchCATMSourceBreakdown,
    type CATMFilters,
    type CATMSourceRow,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, fmtNum, fmtUSD, CATM_PALETTE, pillStyle, pillActive } from './shared';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string) => void;
}

type ChartType = 'bar' | 'pie';

const CATMLedgerBreakdownCard: React.FC<Props> = ({ filters, granularity, onDrilldown }) => {
    const [data, setData] = useState<CATMSourceRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [chartType, setChartType] = useState<ChartType>('bar');

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        // Using source breakdown as proxy - in production, this would call a ledger-specific endpoint
        fetchCATMSourceBreakdown(filters, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    const handleClick = (source: string) => {
        if (onDrilldown) {
            onDrilldown('jeSource', source);
        }
    };

    // Sort by total amount (debits + credits)
    const chartData = [...data]
        .map(row => ({
            name: row.source || 'Unknown',
            value: row.journal_count,
            total_amount: row.accounted_dr + row.accounted_cr,
            accounted_dr: row.accounted_dr,
            accounted_cr: row.accounted_cr,
        }))
        .sort((a, b) => b.total_amount - a.total_amount)
        .slice(0, 12);

    const total = chartData.reduce((s, d) => s + d.value, 0);

    const renderContent = () => {
        if (loading) return <Spinner />;
        if (!data.length) return <NoData />;

        if (chartType === 'bar') {
            return (
                <div style={{ height: 350 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={chartData}
                            margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis
                                dataKey="name"
                                tick={{ fontSize: 10 }}
                                angle={-45}
                                textAnchor="end"
                                height={60}
                            />
                            <YAxis
                                yAxisId="left"
                                tick={{ fontSize: 11 }}
                                tickFormatter={v => fmtNum(v)}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                tick={{ fontSize: 11 }}
                                tickFormatter={v => fmtUSD(v)}
                            />
                            <Tooltip
                                contentStyle={{
                                    background: 'rgba(255,255,255,0.96)',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: 8,
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                                }}
                                formatter={(value, name) => {
                                    if (name === 'value') return [fmtNum(Number(value)), 'Journals'];
                                    return [fmtUSD(Number(value)), name === 'accounted_dr' ? 'Debits' : 'Credits'];
                                }}
                            />
                            <Bar
                                yAxisId="left"
                                dataKey="value"
                                name="Journals"
                                radius={[4, 4, 0, 0]}
                                cursor="pointer"
                                onClick={(_, idx) => chartData[idx] && handleClick(chartData[idx].name)}
                            >
                                {chartData.map((_, idx) => (
                                    <Cell key={idx} fill={CATM_PALETTE[idx % CATM_PALETTE.length]} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            );
        }

        // Pie chart view
        return (
            <div style={{ height: 350, display: 'flex', alignItems: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            outerRadius={130}
                            dataKey="value"
                            nameKey="name"
                            cursor="pointer"
                            onClick={(_, idx) => chartData[idx] && handleClick(chartData[idx].name)}
                            label={({ name, percent }) => `${name} (${((percent ?? 0) * 100).toFixed(0)}%)`}
                            labelLine={{ stroke: '#94a3b8', strokeWidth: 1 }}
                        >
                            {chartData.map((_, idx) => (
                                <Cell key={idx} fill={CATM_PALETTE[idx % CATM_PALETTE.length]} />
                            ))}
                        </Pie>
                        <Tooltip
                            contentStyle={{
                                background: 'rgba(255,255,255,0.96)',
                                border: '1px solid #e5e7eb',
                                borderRadius: 8,
                                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                            }}
                            formatter={(value) => [
                                `${fmtNum(Number(value))} (${((Number(value) / total) * 100).toFixed(1)}%)`,
                                'Journals',
                            ]}
                        />
                    </PieChart>
                </ResponsiveContainer>
            </div>
        );
    };

    return (
        <CATMSection
            title="Activity by Source"
            subtitle="Journal distribution across Oracle JE Sources"
            headerRight={
                <div style={{ display: 'flex', gap: 4 }}>
                    <button
                        onClick={() => setChartType('bar')}
                        style={{
                            ...pillStyle,
                            ...(chartType === 'bar' ? { ...pillActive, background: '#059669', borderColor: '#059669' } : {}),
                        }}
                    >
                        Bar
                    </button>
                    <button
                        onClick={() => setChartType('pie')}
                        style={{
                            ...pillStyle,
                            ...(chartType === 'pie' ? { ...pillActive, background: '#0891b2', borderColor: '#0891b2' } : {}),
                        }}
                    >
                        Pie
                    </button>
                </div>
            }
        >
            {renderContent()}
        </CATMSection>
    );
};

export default CATMLedgerBreakdownCard;
