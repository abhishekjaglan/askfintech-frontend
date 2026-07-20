/**
 * Combined Period Total Card — shows NCR + CATM combined journal counts per
 * period, at whatever granularity is currently selected. Rendered directly
 * below the "By Period" row (NCR) / KPI summary (CATM), regardless of which
 * dataset the toggle is currently showing.
 *
 * Business logic: NCR's count and CATM's count are each computed independently
 * by their own backend (respecting each dataset's own batch/header/line
 * semantics), then the two FINAL per-period counts are summed client-side —
 * never a raw UNION of rows, which would risk double-counting or losing
 * dataset-specific counting rules.
 */
import React, { useEffect, useState } from 'react';
import { fetchKPIs, type MJEFilters, type Granularity } from '../../services/mjeAnalyticsApi';
import { fetchCATMKPIs, type CATMFilters } from '../../services/catmAnalyticsApi';
import { Spinner, fmtNum } from '../catm/shared';

/** Format period YYYYMM integer to "Jan 2026" style (mirrors KPISummaryCard's formatPeriod) */
function formatPeriod(period: number): string {
    const str = String(period);
    const year = str.slice(0, 4);
    const month = parseInt(str.slice(4, 6), 10);
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${monthNames[month - 1] ?? month} ${year}`;
}

interface Props {
    mjeFilters: MJEFilters;
    catmFilters: CATMFilters;
    /** Shared granularity applied to BOTH datasets so their counts are comparable before summing. */
    granularity: Granularity;
    /** Same period list as the "By Period" row, so zero-count periods still show. */
    selectedPeriods?: string[];
}

const CombinedPeriodTotalCard: React.FC<Props> = ({ mjeFilters, catmFilters, granularity, selectedPeriods }) => {
    const [ncrByPeriod, setNcrByPeriod] = useState<{ period: number; journal_count: number }[]>([]);
    const [catmByPeriod, setCatmByPeriod] = useState<{ period: number; journal_count: number }[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        Promise.all([
            fetchKPIs(mjeFilters, granularity),
            fetchCATMKPIs(catmFilters, granularity),
        ])
            .then(([ncr, catm]) => {
                if (cancelled) return;
                setNcrByPeriod(ncr.byPeriod);
                setCatmByPeriod(catm.byPeriod);
            })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [mjeFilters, catmFilters, granularity]);

    if (loading) return <Spinner />;

    const ncrMap = new Map(ncrByPeriod.map(p => [p.period, p.journal_count]));
    const catmMap = new Map(catmByPeriod.map(p => [p.period, p.journal_count]));

    const periods = selectedPeriods && selectedPeriods.length > 0
        ? [...selectedPeriods].map(Number).sort((a, b) => a - b)
        : [...new Set([...ncrMap.keys(), ...catmMap.keys()])].sort((a, b) => a - b);

    if (periods.length === 0) return null;

    const rows = periods.map(period => {
        const ncrCount = ncrMap.get(period) ?? 0;
        const catmCount = catmMap.get(period) ?? 0;
        return { period, total: ncrCount + catmCount };
    });

    return (
        <div style={{
            background: '#ffffff', borderRadius: 12, padding: '14px 20px',
            border: '1px solid #e8eaed', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center',
        }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginRight: 4 }}>Combined Total (NCR + CATM):</span>
            {rows.map(r => (
                <span key={r.period} style={{
                    background: r.total > 0 ? '#ecfdf5' : '#f8f8f8',
                    border: `1px solid ${r.total > 0 ? '#a7f3d0' : '#e5e5e5'}`,
                    borderRadius: 8,
                    padding: '4px 10px', fontSize: 11,
                    color: r.total > 0 ? '#047857' : '#9ca3af',
                    fontWeight: 600,
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                }}>
                    {formatPeriod(r.period)} <span style={{
                        color: r.total > 0 ? '#059669' : '#d1d5db',
                        fontWeight: 800
                    }}>{fmtNum(r.total)}</span>
                </span>
            ))}
        </div>
    );
};

export default CombinedPeriodTotalCard;
