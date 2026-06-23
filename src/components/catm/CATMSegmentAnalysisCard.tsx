/**
 * CATM Segment Analysis Card — Donut charts showing breakdown by Oracle Segments.
 * Toggleable between Segment1 (Company Code) and Segment3 (Natural Account).
 * Self-contained: fetches its own data.
 */
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
    PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
} from 'recharts';
import {
    fetchCATMSegmentBreakdown,
    type CATMFilters,
    type CATMSegmentRow,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMSection, Spinner, NoData, fmtNum, fmtUSD, CATM_PALETTE, pillStyle, pillActive } from './shared';
import CardExportMenu from '../mje/CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string) => void;
}

type SegmentType = 1 | 3;

const SEGMENT_LABELS: Record<SegmentType, string> = {
    1: 'Company Code (Segment 1)',
    3: 'Natural Account (Segment 3)',
};

const CATMSegmentAnalysisCard: React.FC<Props> = ({ filters, granularity, onDrilldown }) => {
    const [segmentType, setSegmentType] = useState<SegmentType>(1);
    const [data, setData] = useState<CATMSegmentRow[]>([]);
    const [loading, setLoading] = useState(true);
    const cardRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchCATMSegmentBreakdown(filters, segmentType, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, segmentType, granularity]);

    const handleClick = useCallback((segmentValue: string) => {
        if (onDrilldown) {
            onDrilldown(segmentType === 1 ? 'segment1' : 'segment3', segmentValue);
        }
    }, [onDrilldown, segmentType]);

    // Prepare data for pie chart
    const chartData = [...data]
        .sort((a, b) => b.journal_count - a.journal_count)
        .slice(0, 10)
        .map(row => ({
            name: row.segment_value || 'Unknown',
            value: row.journal_count,
            accounted_dr: row.accounted_dr,
            accounted_cr: row.accounted_cr,
        }));

    // Calculate total for "Others" if there are more than 10 segments
    const othersCount = data.slice(10).reduce((sum, row) => sum + row.journal_count, 0);
    if (othersCount > 0) {
        const othersDr = data.slice(10).reduce((sum, row) => sum + row.accounted_dr, 0);
        const othersCr = data.slice(10).reduce((sum, row) => sum + row.accounted_cr, 0);
        chartData.push({
            name: 'Others',
            value: othersCount,
            accounted_dr: othersDr,
            accounted_cr: othersCr,
        });
    }

    const total = chartData.reduce((s, d) => s + d.value, 0);
    const filePrefix = segmentType === 1 ? 'catm_segment1_analysis' : 'catm_segment3_analysis';

    const handleExportCSV = () => {
        exportToCSV(data, filePrefix, [
            { key: 'segment', header: 'Segment' },
            { key: 'segment_value', header: 'Segment Value' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'accounted_dr', header: 'Accounted Debits' },
            { key: 'accounted_cr', header: 'Accounted Credits' },
        ]);
    };

    const handleExportPDF = async () => {
        if (cardRef.current) {
            await exportToPDF(cardRef.current, filePrefix, {
                title: `CATM ${SEGMENT_LABELS[segmentType]}`,
                orientation: 'landscape',
            });
        }
    };

    const renderContent = () => {
        if (loading) return <Spinner />;
        if (!data.length) return <NoData />;

        return (
            <div ref={cardRef} style={{ display: 'flex', gap: 24 }}>
                {/* Donut Chart */}
                <div style={{ flex: 1, height: 350 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={chartData}
                                cx="50%"
                                cy="50%"
                                innerRadius={70}
                                outerRadius={120}
                                paddingAngle={2}
                                dataKey="value"
                                nameKey="name"
                                cursor="pointer"
                                onClick={(d) => d.name !== 'Others' && handleClick(d.name)}
                            >
                                {chartData.map((_, idx) => (
                                    <Cell key={idx} fill={CATM_PALETTE[idx % CATM_PALETTE.length]} />
                                ))}
                            </Pie>
                            <Tooltip
                                formatter={(value, name) => [
                                    `${fmtNum(Number(value))} (${((Number(value) / total) * 100).toFixed(1)}%)`,
                                    String(name),
                                ]}
                                contentStyle={{
                                    background: 'rgba(255,255,255,0.96)',
                                    border: '1px solid #e5e7eb',
                                    borderRadius: 8,
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                                }}
                            />
                            <Legend
                                layout="vertical"
                                align="right"
                                verticalAlign="middle"
                                formatter={(value: string, entry) => (
                                    <span style={{ color: '#374151', fontSize: 11 }}>
                                        {value}
                                        <span style={{ marginLeft: 6, color: '#9ca3af' }}>
                                            {fmtNum((entry.payload as { value: number })?.value || 0)}
                                        </span>
                                    </span>
                                )}
                            />
                        </PieChart>
                    </ResponsiveContainer>
                </div>

                {/* Summary Stats */}
                <div style={{ flex: 1, maxHeight: 350, overflow: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                        <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb', position: 'sticky', top: 0 }}>
                                <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 600 }}>
                                    {segmentType === 1 ? 'Company' : 'Account'}
                                </th>
                                <th style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600 }}>Journals</th>
                                <th style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600 }}>%</th>
                                <th style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600 }}>Net Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {chartData.map((row, idx) => (
                                <tr
                                    key={row.name}
                                    style={{
                                        borderBottom: '1px solid #f1f5f9',
                                        cursor: row.name !== 'Others' ? 'pointer' : 'default',
                                        transition: 'background 0.15s',
                                    }}
                                    onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                    onClick={() => row.name !== 'Others' && handleClick(row.name)}
                                >
                                    <td style={{ padding: '8px 12px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <span style={{
                                                width: 10,
                                                height: 10,
                                                borderRadius: '50%',
                                                background: CATM_PALETTE[idx % CATM_PALETTE.length],
                                            }} />
                                            <span style={{
                                                fontWeight: row.name === 'Others' ? 400 : 600,
                                                fontStyle: row.name === 'Others' ? 'italic' : 'normal',
                                            }}>
                                                {row.name}
                                            </span>
                                        </div>
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600 }}>
                                        {fmtNum(row.value)}
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'right', color: '#6b7280' }}>
                                        {((row.value / total) * 100).toFixed(1)}%
                                    </td>
                                    <td style={{
                                        padding: '8px 12px',
                                        textAlign: 'right',
                                        color: row.accounted_dr - row.accounted_cr >= 0 ? '#059669' : '#dc2626',
                                        fontWeight: 600,
                                    }}>
                                        {fmtUSD(row.accounted_dr - row.accounted_cr)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr style={{ background: '#f1f5f9', fontWeight: 700 }}>
                                <td style={{ padding: '8px 12px' }}>Total</td>
                                <td style={{ padding: '8px 12px', textAlign: 'right' }}>{fmtNum(total)}</td>
                                <td style={{ padding: '8px 12px', textAlign: 'right' }}>100%</td>
                                <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                                    {fmtUSD(chartData.reduce((s, r) => s + r.accounted_dr - r.accounted_cr, 0))}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        );
    };

    return (
        <CATMSection
            title="Segment Analysis"
            subtitle={SEGMENT_LABELS[segmentType]}
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                        <button
                            onClick={() => setSegmentType(1)}
                            style={{ ...pillStyle, ...(segmentType === 1 ? { ...pillActive, background: '#059669', borderColor: '#059669' } : {}) }}
                        >
                            Company (S1)
                        </button>
                        <button
                            onClick={() => setSegmentType(3)}
                            style={{ ...pillStyle, ...(segmentType === 3 ? { ...pillActive, background: '#0891b2', borderColor: '#0891b2' } : {}) }}
                        >
                            Account (S3)
                        </button>
                    </div>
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

export default CATMSegmentAnalysisCard;
