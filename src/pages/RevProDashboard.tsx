/**
 * RevPro-GL Reconciliation Dashboard
 *
 * Single-page layout (mirrors MJEDashboard): sticky header, collapsible filter
 * panel, KPI summary row, and a responsive chart grid. Each card fetches its
 * own data via useEffect/useState (no centralized fetch), matching the
 * established MJE/ATR pattern.
 */
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchFilterOptions } from '../services/revProAnalyticsApi';
import type { RevProFilterOptions } from '../services/revProAnalyticsApi';
import { useRevProFilterStore } from '../stores/revProFilterStore';
import DataLoadStatusBanner from '../components/DataLoadStatusBanner';
import {
    RevProKPISummaryCard,
    StatusDistributionDonutCard,
    StatusByRegionCard,
    StatusTrendsCard,
    AmountBreakdownCard,
    OutOfBalanceRecordsCard,
    BalanceVarianceByRegionCard,
    RevProFilterPanel,
} from '../components/revpro';
import { REVPRO_ACCENT } from '../components/revpro/shared';

const RevProDashboard: React.FC = () => {
    const navigate = useNavigate();

    const [filterOptions, setFilterOptions] = useState<RevProFilterOptions | null>(null);
    const filters = useRevProFilterStore((s) => s.filters);
    const setFilters = useRevProFilterStore((s) => s.setFilters);
    const clearFilters = useRevProFilterStore((s) => s.clearFilters);

    useEffect(() => {
        fetchFilterOptions().then(setFilterOptions).catch(console.warn);
    }, []);

    const goToDrilldown = useCallback((params: Record<string, string>) => {
        const search = new URLSearchParams(params);
        navigate(`/reconciliation/revpro/drilldown?${search.toString()}`);
    }, [navigate]);

    const handleStatusDrilldown = useCallback((status: string) => goToDrilldown({ status }), [goToDrilldown]);
    const handleRegionDrilldown = useCallback((region: string) => goToDrilldown({ region }), [goToDrilldown]);
    const handleStatusRegionDrilldown = useCallback(
        (region: string, status: string) => goToDrilldown({ region, status }),
        [goToDrilldown],
    );
    const handleAmountDrilldown = useCallback(
        (dimension: 'region' | 'status', value: string) => goToDrilldown({ [dimension]: value }),
        [goToDrilldown],
    );

    return (
        <div style={{ minHeight: '100vh', background: '#f8fafc', overflowY: 'auto' }}>
            {/* ---- Sticky header ---- */}
            <div
                style={{
                    position: 'sticky',
                    top: 0,
                    zIndex: 40,
                    background: `linear-gradient(135deg, #064e3b 0%, #065f46 50%, ${REVPRO_ACCENT} 100%)`,
                    padding: '14px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    flexWrap: 'wrap',
                    gap: 8,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <button
                        onClick={() => navigate('/reconciliation')}
                        style={{
                            background: 'rgba(255,255,255,0.15)', border: 'none', cursor: 'pointer',
                            fontSize: 18, padding: '6px 10px', borderRadius: 8, color: '#fff',
                        }}
                        title="Back to Finance Insights & Analytics"
                    >
                        ←
                    </button>
                    <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#fff', letterSpacing: -0.3 }}>
                        RevPro-GL Reconciliation
                    </h1>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button
                        onClick={() => navigate('/reconciliation/revpro/drilldown')}
                        style={{
                            background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)',
                            color: '#fff', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                        }}
                    >
                        Drilldown →
                    </button>
                </div>
            </div>

            <DataLoadStatusBanner jobName="REVPRO_LOAD" dataSourceName="RevPro-GL Data" />

            {/* ---- Filter panel ---- */}
            <RevProFilterPanel filters={filters} options={filterOptions} onChange={setFilters} onClear={clearFilters} />

            {/* ---- Content ---- */}
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
                <RevProKPISummaryCard filters={filters} />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <StatusDistributionDonutCard filters={filters} onDrilldown={handleStatusDrilldown} />
                    <StatusByRegionCard filters={filters} onDrilldown={handleStatusRegionDrilldown} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <OutOfBalanceRecordsCard filters={filters} onDrilldown={handleRegionDrilldown} />
                    <BalanceVarianceByRegionCard filters={filters} onDrilldown={handleRegionDrilldown} />
                </div>

                <AmountBreakdownCard filters={filters} onDrilldown={handleAmountDrilldown} />

                <StatusTrendsCard filters={filters} />
            </div>
        </div>
    );
};

export default RevProDashboard;
