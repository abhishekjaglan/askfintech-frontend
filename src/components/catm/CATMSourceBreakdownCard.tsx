/**
 * CATM Source Breakdown Card — Horizontal bar chart showing journal entry counts by JE Source.
 * Self-contained: fetches its own data.
 */
import React, { useEffect, useState } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import {
    fetchCATMSourceBreakdown,
    type CATMFilters,
    type CATMSourceRow,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, fmtNum, fmtUSD, CATM_PALETTE } from './shared';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string) => void;
}

const CATMSourceBreakdownCard: React.FC<Props> = ({ filters, granularity, onDrilldown }) => {
    const [data, setData] = useState<CATMSourceRow[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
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

    if (loading) return <CATMSection title="Journal Entry Sources"><Spinner /></CATMSection>;
    if (!data.length) return <CATMSection title="Journal Entry Sources"><NoData /></CATMSection>;

    // Prepare data for chart (sorted by journal_count descending)
    const chartData = [...data]
        .sort((a, b) => b.journal_count - a.journal_count)
        .slice(0, 15)
        .map(row => ({
            source: row.source || 'Unknown',
            journal_count: row.journal_count,
            accounted_dr: row.accounted_dr,
            accounted_cr: row.accounted_cr,
        }));

    return (
        <CATMSection
            title="Journal Entry Sources"
            subtitle="Breakdown by JE Source (Oracle ERP)"
        >
            <div style={{ display: 'flex', gap: 24 }}>
                {/* Bar Chart */}
                <div style={{ flex: 2, height: 400 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={chartData}
                            layout="vertical"
                            margin={{ top: 5, right: 30, left: 80, bottom: 5 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis type="number" tickFormatter={v => fmtNum(v)} />
                            <YAxis
                                type="category"
                                dataKey="source"
                                width={75}
                                tick={{ fontSize: 11 }}
                            />
                            <Tooltip
                                formatter={(value) => [fmtNum(Number(value)), 'Journals']}
                                contentStyle={{
                                    background: 'rgba(255,255,255,0.96)',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: 8,
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                                }}
                            />
                            <Bar
                                dataKey="journal_count"
                                radius={[0, 4, 4, 0]}
                                cursor="pointer"
                                onClick={(_, idx) => chartData[idx] && handleClick(chartData[idx].source)}
                            >
                                {chartData.map((_, idx) => (
                                    <Cell key={idx} fill={CATM_PALETTE[idx % CATM_PALETTE.length]} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                {/* Summary Table */}
                <div style={{ flex: 1, maxHeight: 400, overflow: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                        <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb' }}>
                                <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 600 }}>Source</th>
                                <th style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600 }}>Journals</th>
                                <th style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600 }}>Debits</th>
                                <th style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600 }}>Credits</th>
                            </tr>
                        </thead>
                        <tbody>
                            {chartData.map((row, idx) => (
                                <tr
                                    key={row.source}
                                    style={{
                                        borderBottom: '1px solid #f1f5f9',
                                        cursor: 'pointer',
                                        transition: 'background 0.15s',
                                    }}
                                    onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                    onClick={() => handleClick(row.source)}
                                >
                                    <td style={{ padding: '8px 12px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <span style={{
                                                width: 10,
                                                height: 10,
                                                borderRadius: 2,
                                                background: CATM_PALETTE[idx % CATM_PALETTE.length],
                                            }} />
                                            {row.source}
                                        </div>
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600 }}>
                                        {fmtNum(row.journal_count)}
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'right', color: '#059669' }}>
                                        {fmtUSD(row.accounted_dr)}
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'right', color: '#dc2626' }}>
                                        {fmtUSD(row.accounted_cr)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </CATMSection>
    );
};

export default CATMSourceBreakdownCard;
