/**
 * KPI Summary Card — shows KPI tiles and period breakdown tags.
 * Self-contained: fetches its own data.
 */
import React, { useEffect, useState, useRef } from 'react';
import { fetchKPIs, type MJEFilters, type KPISummary, type PeriodKPI, type Granularity } from '../../services/mjeAnalyticsApi';
import { KPICard, Spinner, fmtNum, fmtUSD } from '../catm/shared';
// import CardExportMenu from './CardExportMenu';
// import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

/** Format period YYYYMM integer to "Jan 2026" style */
function formatPeriod(period: number): string {
    const str = String(period);
    const year = str.slice(0, 4);
    const month = parseInt(str.slice(4, 6), 10);
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${monthNames[month - 1] ?? month} ${year}`;
}

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    /** The periods that are actively selected/queried (e.g. from the 6-month toggle) */
    selectedPeriods?: string[];
}

const KPISummaryCard: React.FC<Props> = ({ filters, granularity, selectedPeriods }) => {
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

    const kpiRef = useRef<HTMLDivElement>(null);

    // const handleExportCSV = () => {
    //     if (!data) return;
    //     const summaryRow: Record<string, unknown> = {
    //         period: 'SUMMARY',
    //         entry_count: data.summary.total_entries,
    //         usd_volume: data.summary.total_usd_volume,
    //         unique_users: data.summary.unique_users,
    //         unique_accounts: data.summary.unique_accounts,
    //     };
    //     exportToCSV(
    //         [summaryRow, ...data.byPeriod] as any,
    //         'kpi_summary',
    //         [
    //             { key: 'period', header: 'Period' },
    //             { key: 'entry_count', header: 'Entry Count' },
    //             { key: 'usd_volume', header: 'USD Volume' },
    //             { key: 'unique_users', header: 'Unique Users' },
    //             { key: 'unique_accounts', header: 'Unique Accounts' },
    //         ],
    //     );
    // };

    // const handleExportPDF = async () => {
    //     if (kpiRef.current) {
    //         await exportToPDF(kpiRef.current, 'kpi_summary', {
    //             title: 'KPI Summary',
    //             orientation: 'landscape',
    //         });
    //     }
    // };

    if (loading) return <Spinner />;
    if (!data) return null;

    return (
        <div ref={kpiRef} style={{ position: 'relative' }}>
            {/* <div style={{ position: 'absolute', top: 0, right: 0, zIndex: 1 }}>
                <CardExportMenu
                    onExportCSV={handleExportCSV}
                    onExportPDF={handleExportPDF}
                    disabled={!data}
                />
            </div> */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                <KPICard label="Total Journals" value={fmtNum(data.summary.total_journals)} accent="#6366f1" />
                <KPICard label="USD Volume" value={fmtUSD(Number(data.summary.total_usd_volume))}
                    sub={`↑ ${fmtUSD(Number(data.summary.total_debits_usd))} debits  ↓ ${fmtUSD(Number(data.summary.total_credits_usd))} credits`}
                    accent="#22c55e" />
                <KPICard label="Unique Users" value={fmtNum(data.summary.unique_users)} accent="#f59e0b" />
            </div>

            {(() => {
                // Merge selected periods with actual data: show all queried months (even with 0 entries)
                const backendPeriods = data.byPeriod;
                const periodsToShow = selectedPeriods && selectedPeriods.length > 0
                    ? [...selectedPeriods]
                        .map(Number)
                        .sort((a, b) => a - b)
                        .map(p => {
                            const match = backendPeriods.find(bp => bp.period === p);
                            return { period: p, journal_count: match?.journal_count ?? 0 };
                        })
                    : backendPeriods;

                return periodsToShow.length > 0 ? (
                <div style={{
                    background: '#ffffff', borderRadius: 12, padding: '14px 20px',
                    border: '1px solid #e8eaed', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 16,
                }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginRight: 4 }}>By Period:</span>
                    {periodsToShow.map(p => (
                        <span key={p.period} style={{
                            background: p.journal_count > 0 ? '#f0f0ff' : '#f8f8f8',
                            border: `1px solid ${p.journal_count > 0 ? '#e0e0ff' : '#e5e5e5'}`,
                            borderRadius: 8,
                            padding: '4px 10px', fontSize: 11,
                            color: p.journal_count > 0 ? '#4338ca' : '#9ca3af',
                            fontWeight: 600,
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                        }}>
                            {formatPeriod(p.period)} <span style={{
                                color: p.journal_count > 0 ? '#6366f1' : '#d1d5db',
                                fontWeight: 800
                            }}>{fmtNum(p.journal_count)}</span>
                        </span>
                    ))}
                </div>
                ) : null;
            })()}
        </div>
    );
};

export default KPISummaryCard;
