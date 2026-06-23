/**
 * CATM KPI Summary Card — shows KPI tiles and period breakdown tags.
 * Self-contained: fetches its own data.
 */
import React, { useEffect, useState } from 'react';
import {
    fetchCATMKPIs,
    type CATMFilters,
    type CATMKPISummary,
    type CATMPeriodKPI,
    type Granularity,
} from '../../services/catmAnalyticsApi';
import { CATMKPICard, Spinner, fmtNum, fmtUSD, fmtPeriod } from './shared';

interface Props {
    filters: CATMFilters;
    granularity: Granularity;
}

const CATMKPISummaryCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<{ summary: CATMKPISummary; byPeriod: CATMPeriodKPI[] } | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchCATMKPIs(filters, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    if (loading) return <Spinner />;
    if (!data) return null;

    const { summary, byPeriod } = data;

    return (
        <div>
            {/* KPI Cards Row */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                <CATMKPICard
                    label="Total Journals"
                    value={fmtNum(summary.total_journals)}
                    accent="#059669"
                    icon={
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                    }
                />
                <CATMKPICard
                    label="Accounted Debits"
                    value={fmtUSD(Number(summary.total_accounted_dr))}
                    accent="#0d9488"
                    icon={
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                        </svg>
                    }
                />
                <CATMKPICard
                    label="Accounted Credits"
                    value={fmtUSD(Number(summary.total_accounted_cr))}
                    accent="#0891b2"
                    icon={
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />
                        </svg>
                    }
                />
                <CATMKPICard
                    label="Net Amount"
                    value={fmtUSD(Number(summary.net_amount))}
                    sub={Number(summary.net_amount) >= 0 ? 'Net Debit' : 'Net Credit'}
                    accent={Number(summary.net_amount) >= 0 ? '#059669' : '#dc2626'}
                />
                <CATMKPICard
                    label="Unique Users"
                    value={fmtNum(summary.unique_users)}
                    accent="#7c3aed"
                    icon={
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                    }
                />
                <CATMKPICard
                    label="Unique Ledgers"
                    value={fmtNum(summary.unique_ledgers)}
                    accent="#4f46e5"
                    icon={
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                    }
                />
                <CATMKPICard
                    label="Unique Sources"
                    value={fmtNum(summary.unique_sources)}
                    accent="#2563eb"
                    icon={
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
                        </svg>
                    }
                />
            </div>

            {/* Period Breakdown Tags */}
            {byPeriod.length > 0 && (
                <div style={{
                    background: '#ffffff',
                    borderRadius: 12,
                    padding: '14px 20px',
                    border: '1px solid #e8eaed',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    alignItems: 'center',
                    marginTop: 16,
                }}>
                    <span style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: '#64748b',
                        marginRight: 4,
                    }}>
                        By Period:
                    </span>
                    {[...byPeriod].sort((a, b) => a.period - b.period).map(p => (
                        <span
                            key={p.period}
                            style={{
                                background: '#ecfdf5',
                                border: '1px solid #a7f3d0',
                                borderRadius: 8,
                                padding: '4px 10px',
                                fontSize: 11,
                                color: '#059669',
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                            }}
                        >
                            {fmtPeriod(p.period)}
                            <span style={{ color: '#047857', fontWeight: 800 }}>
                                {fmtNum(p.journal_count)}
                            </span>
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
};

export default CATMKPISummaryCard;
