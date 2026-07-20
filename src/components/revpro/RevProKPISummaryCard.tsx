/**
 * RevPro-GL KPI Summary — top-level KPI tiles row.
 */
import React, { useEffect, useState } from 'react';
import { fetchKPIs } from '../../services/revProAnalyticsApi';
import type { RevProFilters, RevProKPISummary } from '../../services/revProAnalyticsApi';
import { KPICard, Spinner, fmtUSD, fmtNum, REVPRO_ACCENT } from './shared';

interface Props {
    filters: RevProFilters;
}

const RevProKPISummaryCard: React.FC<Props> = ({ filters }) => {
    const [data, setData] = useState<RevProKPISummary | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchKPIs(filters)
            .then((d) => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters]);

    if (loading) return <Spinner />;
    if (!data) return null;

    return (
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <KPICard label="Total Records" value={fmtNum(data.total_records)} accent={REVPRO_ACCENT} />
            <KPICard
                label="Total Amount (USD)"
                value={fmtUSD(data.total_amount_usd)}
                sub="FX-covered periods only"
                accent="#2563eb"
            />
            <KPICard
                label="Out-of-Balance"
                value={fmtNum(data.out_of_balance_count)}
                sub={fmtUSD(data.out_of_balance_amount_usd)}
                accent="#dc2626"
            />
            <KPICard label="Distinct Statuses" value={fmtNum(data.distinct_statuses)} accent="#7c3aed" />
            <KPICard label="Unique Regions" value={fmtNum(data.unique_regions)} accent="#0284c7" />
            <KPICard label="Unique Ledgers" value={fmtNum(data.unique_ledgers)} accent="#b45309" />
        </div>
    );
};

export default RevProKPISummaryCard;
