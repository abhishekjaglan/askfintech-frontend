/**
 * KPI Summary Card — shows KPI tiles and period breakdown tags.
 * Self-contained: fetches its own data.
 */
import React, { useEffect, useState } from 'react';
import { fetchKPIs, type MJEFilters, type KPISummary, type PeriodKPI, type Granularity } from '../../services/mjeAnalyticsApi';
import { KPICard, Spinner, fmtNum, fmtUSD } from './shared';

interface Props { filters: MJEFilters; granularity: Granularity; }

const KPISummaryCard: React.FC<Props> = ({ filters, granularity }) => {
    const [data, setData] = useState<{ summary: KPISummary; byPeriod: PeriodKPI[] } | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchKPIs(filters, granularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, granularity]);

    if (loading) return <Spinner />;
    if (!data) return null;

    return (
        <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                <KPICard icon="📊" label="Total Journal Entries" value={fmtNum(data.summary.total_entries)} accent="#6366f1" />
                <KPICard icon="💰" label="USD Volume" value={fmtUSD(Number(data.summary.total_usd_volume))}
                    sub={`↑ ${fmtUSD(Number(data.summary.total_debits_usd))} debits  ↓ ${fmtUSD(Number(data.summary.total_credits_usd))} credits`}
                    accent="#22c55e" />
                <KPICard icon="👤" label="Unique Users" value={fmtNum(data.summary.unique_users)} accent="#f59e0b" />
                <KPICard icon="🏦" label="Accounts" value={fmtNum(data.summary.unique_accounts)} accent="#06b6d4" />
                <KPICard icon="🌍" label="Regions" value={fmtNum(data.summary.unique_regions)} accent="#8b5cf6" />
                <KPICard icon="🏷️" label="Entry Types" value={fmtNum(data.summary.unique_entry_types)} accent="#ef4444" />
                <KPICard icon="💱" label="Currencies" value={fmtNum(data.summary.unique_currencies)} accent="#14b8a6" />
            </div>

            {data.byPeriod.length > 0 && (
                <div style={{
                    background: '#ffffff', borderRadius: 12, padding: '14px 20px',
                    border: '1px solid #e8eaed', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 16,
                }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginRight: 4 }}>📅 By Period:</span>
                    {data.byPeriod.map(p => (
                        <span key={p.period} style={{
                            background: '#f0f0ff', border: '1px solid #e0e0ff', borderRadius: 8,
                            padding: '4px 10px', fontSize: 11, color: '#4338ca', fontWeight: 600,
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                        }}>
                            {p.period} <span style={{ color: '#6366f1', fontWeight: 800 }}>{fmtNum(p.entry_count)}</span>
                        </span>
                    ))}
                </div>
            )}
        </>
    );
};

export default KPISummaryCard;
