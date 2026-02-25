/**
 * MJE Analytics Dashboard
 * Interactive dashboard for Manual Journal Entry analysis with
 * KPIs, trend charts, account/region/user breakdowns, and a cross-attribute matrix table.
 */

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
    createColumnHelper,
    type SortingState,
    type ColumnFiltersState,
} from '@tanstack/react-table';
import { useNavigate } from 'react-router-dom';
import {
    fetchFilterOptions,
    fetchKPIs,
    fetchTopAccounts,
    fetchEntryTypeTrends,
    fetchRegionBreakdown,
    fetchUserActivity,
    fetchHFMProducts,
    fetchAccountTrends,
    fetchMatrix,
    type MJEFilters,
    type KPISummary,
    type PeriodKPI,
    type TopAccountRow,
    type EntryTypeTrendRow,
    type RegionRow,
    type RegionByEntryTypeRow,
    type UserActivityRow,
    type HFMProductRow,
    type AccountTrendRow,
    type FilterOptions,
} from '../services/mjeAnalyticsApi';

// -------------------------------------------------------------------
// Color palette
// -------------------------------------------------------------------

const COLORS = ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4', '#ea7ccc', '#48b8d0'];

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

const fmtUSD = (n: number) => {
    if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toFixed(0)}`;
};

const fmtNum = (n: number) => n.toLocaleString();

// -------------------------------------------------------------------
// Sub-components
// -------------------------------------------------------------------

/** KPI Card */
const KPICard: React.FC<{ label: string; value: string; sub?: string; icon: string }> = ({ label, value, sub, icon }) => (
    <div style={{
        background: '#fff', borderRadius: 12, padding: '20px 24px', flex: '1 1 180px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #e8ecf1',
        display: 'flex', flexDirection: 'column', gap: 4, minWidth: 170,
    }}>
        <div style={{ fontSize: 24 }}>{icon}</div>
        <div style={{ fontSize: 13, color: '#6b7280', fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: 26, fontWeight: 700, color: '#111827' }}>{value}</div>
        {sub && <div style={{ fontSize: 12, color: '#9ca3af' }}>{sub}</div>}
    </div>
);

/** Section wrapper */
const Section: React.FC<{ title: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ title, children, style }) => (
    <div style={{
        background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
        border: '1px solid #e8ecf1', ...style,
    }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: '#1f2937' }}>{title}</h3>
        {children}
    </div>
);

/** Loading spinner */
const Spinner: React.FC = () => (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 40 }}>
        <div style={{
            width: 36, height: 36, border: '3px solid #e5e7eb', borderTopColor: '#5470c6',
            borderRadius: '50%', animation: 'spin 0.8s linear infinite',
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
);

// -------------------------------------------------------------------
// Main Dashboard component
// -------------------------------------------------------------------

const MJEDashboard: React.FC = () => {
    const navigate = useNavigate();

    // --- Filter state ---
    const [filterOptions, setFilterOptions] = useState<FilterOptions | null>(null);
    const [filters, setFilters] = useState<MJEFilters>({});
    const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month'>('week');
    const [accountMetric, setAccountMetric] = useState<'count' | 'volume'>('count');

    // --- Data state ---
    const [loading, setLoading] = useState(true);
    const [kpiData, setKpiData] = useState<{ summary: KPISummary; byPeriod: PeriodKPI[] } | null>(null);
    const [topAccounts, setTopAccounts] = useState<TopAccountRow[]>([]);
    const [entryTypeTrends, setEntryTypeTrends] = useState<EntryTypeTrendRow[]>([]);
    const [regionData, setRegionData] = useState<{ breakdown: RegionRow[]; byEntryType: RegionByEntryTypeRow[] } | null>(null);
    const [userActivity, setUserActivity] = useState<UserActivityRow[]>([]);
    const [hfmProducts, setHfmProducts] = useState<HFMProductRow[]>([]);
    const [accountTrends, setAccountTrends] = useState<AccountTrendRow[]>([]);
    const [matrixData, setMatrixData] = useState<Record<string, any>[]>([]);

    // --- Table state ---
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

    // --- Load filter options on mount ---
    useEffect(() => {
        fetchFilterOptions().then(setFilterOptions).catch(console.error);
    }, []);

    // --- Load all data when filters or groupBy change ---
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [kpis, accounts, etTrends, regions, users, hfm, acctTrends, matrix] = await Promise.all([
                fetchKPIs(filters),
                fetchTopAccounts(filters, 20, accountMetric),
                fetchEntryTypeTrends(filters, groupBy),
                fetchRegionBreakdown(filters),
                fetchUserActivity(filters, 20),
                fetchHFMProducts(filters),
                fetchAccountTrends(filters, groupBy),
                fetchMatrix(filters, ['region', 'entryType', 'account', 'period'], 200),
            ]);
            setKpiData(kpis);
            setTopAccounts(accounts);
            setEntryTypeTrends(etTrends);
            setRegionData(regions);
            setUserActivity(users);
            setHfmProducts(hfm);
            setAccountTrends(acctTrends);
            setMatrixData(matrix.data);
        } catch (err) {
            console.error('Dashboard load error:', err);
        } finally {
            setLoading(false);
        }
    }, [filters, groupBy, accountMetric]);

    useEffect(() => { loadData(); }, [loadData]);

    // --- Filter bar update ---
    const updateFilter = (key: keyof MJEFilters, val: string) => {
        setFilters(prev => {
            const next = { ...prev };
            if (val) { (next as any)[key] = val; } else { delete (next as any)[key]; }
            return next;
        });
    };

    // ===============================================================
    // ECharts option builders
    // ===============================================================

    /** Entry Type Trends — multi-series line chart */
    const entryTypeTrendsOption = useMemo(() => {
        if (!entryTypeTrends.length) return null;
        const types = [...new Set(entryTypeTrends.map(r => r.entry_type))];
        const periods = [...new Set(entryTypeTrends.map(r => r.period))].sort();
        return {
            tooltip: { trigger: 'axis' as const },
            legend: { data: types, bottom: 0 },
            grid: { left: 60, right: 20, top: 20, bottom: 50 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 11 } },
            yAxis: { type: 'value' as const, name: 'Entries' },
            series: types.map((t, i) => ({
                name: t,
                type: 'line' as const,
                smooth: true,
                data: periods.map(p => {
                    const row = entryTypeTrends.find(r => r.period === p && r.entry_type === t);
                    return row ? row.entry_count : 0;
                }),
                itemStyle: { color: COLORS[i % COLORS.length] },
            })),
        };
    }, [entryTypeTrends]);

    /** Top Accounts — horizontal bar */
    const topAccountsOption = useMemo(() => {
        if (!topAccounts.length) return null;
        const sorted = [...topAccounts].reverse(); // echarts horizontal bar renders bottom-up
        const valKey = accountMetric === 'volume' ? 'usd_volume' : 'entry_count';
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const } },
            grid: { left: 200, right: 40, top: 10, bottom: 20 },
            xAxis: { type: 'value' as const, name: accountMetric === 'volume' ? 'USD Volume' : 'Entry Count' },
            yAxis: {
                type: 'category' as const,
                data: sorted.map(r => r.account?.length > 28 ? r.account.slice(0, 28) + '…' : r.account),
                axisLabel: { fontSize: 11 },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => ({
                    value: Number(r[valKey]),
                    itemStyle: { color: COLORS[i % COLORS.length] },
                })),
                barMaxWidth: 20,
            }],
        };
    }, [topAccounts, accountMetric]);

    /** Region donut */
    const regionDonutOption = useMemo(() => {
        if (!regionData?.breakdown.length) return null;
        return {
            tooltip: { trigger: 'item' as const, formatter: '{b}: {c} ({d}%)' },
            legend: { orient: 'vertical' as const, right: 10, top: 'center' as const, textStyle: { fontSize: 11 } },
            series: [{
                type: 'pie' as const,
                radius: ['40%', '70%'],
                center: ['40%', '50%'],
                avoidLabelOverlap: true,
                itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
                label: { show: false },
                emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' as const } },
                data: regionData.breakdown.map((r, i) => ({
                    name: r.region, value: r.entry_count, itemStyle: { color: COLORS[i % COLORS.length] },
                })),
            }],
        };
    }, [regionData]);

    /** Region x Entry Type — stacked bar */
    const regionStackedOption = useMemo(() => {
        if (!regionData?.byEntryType.length) return null;
        const regions = [...new Set(regionData.byEntryType.map(r => r.region))];
        const types = [...new Set(regionData.byEntryType.map(r => r.entry_type))];
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const } },
            legend: { data: types, bottom: 0 },
            grid: { left: 60, right: 20, top: 10, bottom: 50 },
            xAxis: { type: 'category' as const, data: regions, axisLabel: { rotate: 20, fontSize: 11 } },
            yAxis: { type: 'value' as const },
            series: types.map((t, i) => ({
                name: t,
                type: 'bar' as const,
                stack: 'total',
                data: regions.map(reg => {
                    const row = regionData.byEntryType.find(r => r.region === reg && r.entry_type === t);
                    return row ? row.entry_count : 0;
                }),
                itemStyle: { color: COLORS[i % COLORS.length] },
            })),
        };
    }, [regionData]);

    /** User Activity — bar chart */
    const userActivityOption = useMemo(() => {
        if (!userActivity.length) return null;
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const } },
            grid: { left: 80, right: 40, top: 10, bottom: 30 },
            xAxis: { type: 'category' as const, data: userActivity.map(r => r.user_id), axisLabel: { rotate: 45, fontSize: 11 } },
            yAxis: { type: 'value' as const, name: 'Entries' },
            series: [{
                type: 'bar' as const,
                data: userActivity.map((r, i) => ({
                    value: r.entry_count, itemStyle: { color: COLORS[i % COLORS.length] },
                })),
                barMaxWidth: 30,
            }],
        };
    }, [userActivity]);

    /** HFM Product — pie */
    const hfmPieOption = useMemo(() => {
        if (!hfmProducts.length) return null;
        return {
            tooltip: { trigger: 'item' as const, formatter: '{b}: {c} ({d}%)' },
            legend: { orient: 'vertical' as const, right: 10, top: 'center' as const, textStyle: { fontSize: 11 } },
            series: [{
                type: 'pie' as const,
                radius: ['35%', '65%'],
                center: ['40%', '50%'],
                data: hfmProducts.map((r, i) => ({
                    name: r.hfm_product, value: r.entry_count, itemStyle: { color: COLORS[i % COLORS.length] },
                })),
                itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
                label: { show: false },
                emphasis: { label: { show: true, fontSize: 13, fontWeight: 'bold' as const } },
            }],
        };
    }, [hfmProducts]);

    /** Account trends — stacked area (top 5) */
    const accountTrendsOption = useMemo(() => {
        if (!accountTrends.length) return null;
        // Determine top 5 accounts by total volume
        const accountTotals: Record<string, number> = {};
        accountTrends.forEach(r => { accountTotals[r.account] = (accountTotals[r.account] || 0) + Number(r.usd_volume); });
        const top5 = Object.entries(accountTotals).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e[0]);
        const periods = [...new Set(accountTrends.map(r => r.period))].sort();
        return {
            tooltip: { trigger: 'axis' as const },
            legend: { data: top5.map(a => a.length > 25 ? a.slice(0, 25) + '…' : a), bottom: 0, textStyle: { fontSize: 10 } },
            grid: { left: 70, right: 20, top: 20, bottom: 60 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 11 } },
            yAxis: { type: 'value' as const, name: 'USD Volume', axisLabel: { formatter: (v: number) => fmtUSD(v) } },
            series: top5.map((acct, i) => ({
                name: acct.length > 25 ? acct.slice(0, 25) + '…' : acct,
                type: 'line' as const,
                stack: 'vol',
                areaStyle: { opacity: 0.4 },
                smooth: true,
                data: periods.map(p => {
                    const row = accountTrends.find(r => r.period === p && r.account === acct);
                    return row ? Number(row.usd_volume) : 0;
                }),
                itemStyle: { color: COLORS[i % COLORS.length] },
            })),
        };
    }, [accountTrends]);

    // ===============================================================
    // Matrix table (TanStack React Table)
    // ===============================================================

    const columnHelper = createColumnHelper<Record<string, any>>();
    const matrixColumns = useMemo(() => {
        if (!matrixData.length) return [];
        const keys = Object.keys(matrixData[0]);
        return keys.map(key =>
            columnHelper.accessor(key, {
                header: key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
                cell: info => {
                    const v = info.getValue();
                    if (typeof v === 'number') {
                        if (key.includes('usd') || key.includes('debit') || key.includes('credit')) return fmtUSD(v);
                        return fmtNum(v);
                    }
                    return v ?? '—';
                },
            })
        );
    }, [matrixData]);

    const table = useReactTable({
        data: matrixData,
        columns: matrixColumns,
        state: { sorting, columnFilters },
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: { pagination: { pageSize: 15 } },
    });

    // ===============================================================
    // Render
    // ===============================================================

    return (
        <div style={{ minHeight: '100vh', background: '#f3f4f6' }}>
            {/* Top bar */}
            <div style={{
                background: '#fff', borderBottom: '1px solid #e5e7eb', padding: '12px 24px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 50,
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button onClick={() => navigate('/')} style={{
                        background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, padding: 4,
                    }} title="Back to Chat">←</button>
                    <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#111827' }}>
                        🏦 MJE Analytics Dashboard
                    </h1>
                </div>
                <div style={{ fontSize: 13, color: '#6b7280' }}>
                    Manual Journal Entry Trend Analysis
                </div>
            </div>

            <div style={{ maxWidth: 1440, margin: '0 auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>

                {/* ---- Filters bar ---- */}
                <div style={{
                    background: '#fff', borderRadius: 12, padding: '16px 20px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: '1px solid #e8ecf1',
                    display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center',
                }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>Filters:</span>

                    {/* Date range */}
                    <input type="date" value={filters.dateFrom || ''} onChange={e => updateFilter('dateFrom', e.target.value)}
                        style={inputStyle} title="From date" placeholder="From" />
                    <span style={{ color: '#9ca3af', fontSize: 13 }}>–</span>
                    <input type="date" value={filters.dateTo || ''} onChange={e => updateFilter('dateTo', e.target.value)}
                        style={inputStyle} title="To date" placeholder="To" />

                    {/* Region */}
                    <select value={filters.region || ''} onChange={e => updateFilter('region', e.target.value)} style={inputStyle}>
                        <option value="">All Regions</option>
                        {filterOptions?.regions.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>

                    {/* Entry type */}
                    <select value={filters.entryType || ''} onChange={e => updateFilter('entryType', e.target.value)} style={inputStyle}>
                        <option value="">All Types</option>
                        {filterOptions?.entryTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>

                    {/* Currency */}
                    <select value={filters.currency || ''} onChange={e => updateFilter('currency', e.target.value)} style={inputStyle}>
                        <option value="">All Currencies</option>
                        {filterOptions?.currencies.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>

                    {/* HFM Product */}
                    <select value={filters.hfmProduct || ''} onChange={e => updateFilter('hfmProduct', e.target.value)} style={inputStyle}>
                        <option value="">All HFM Products</option>
                        {filterOptions?.hfmProducts.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>

                    {/* Group By */}
                    <select value={groupBy} onChange={e => setGroupBy(e.target.value as any)} style={inputStyle}>
                        <option value="day">Daily</option>
                        <option value="week">Weekly</option>
                        <option value="month">Monthly</option>
                    </select>

                    {/* Clear filters */}
                    <button onClick={() => setFilters({})} style={{
                        padding: '6px 14px', borderRadius: 6, border: '1px solid #d1d5db', background: '#f9fafb',
                        cursor: 'pointer', fontSize: 12, color: '#6b7280',
                    }}>Clear</button>
                </div>

                {loading ? <Spinner /> : (
                    <>
                        {/* ---- KPI Cards ---- */}
                        {kpiData && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                                <KPICard icon="📊" label="Total Entries" value={fmtNum(kpiData.summary.total_entries)}
                                    sub={kpiData.byPeriod.map(p => `${p.period}: ${fmtNum(p.entry_count)}`).join(' | ')} />
                                <KPICard icon="💰" label="Total USD Volume" value={fmtUSD(Number(kpiData.summary.total_usd_volume))}
                                    sub={`Debits: ${fmtUSD(Number(kpiData.summary.total_debits_usd))} | Credits: ${fmtUSD(Number(kpiData.summary.total_credits_usd))}`} />
                                <KPICard icon="👤" label="Unique Users" value={fmtNum(kpiData.summary.unique_users)} />
                                <KPICard icon="🏦" label="Unique Accounts" value={fmtNum(kpiData.summary.unique_accounts)} />
                                <KPICard icon="🌍" label="Regions" value={fmtNum(kpiData.summary.unique_regions)} />
                                <KPICard icon="🏷️" label="Entry Types" value={fmtNum(kpiData.summary.unique_entry_types)} />
                                <KPICard icon="💱" label="Currencies" value={fmtNum(kpiData.summary.unique_currencies)} />
                            </div>
                        )}

                        {/* ---- Row 1: Entry Type Trends + Top Accounts ---- */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                            <Section title="Entry Type Trends">
                                {entryTypeTrendsOption
                                    ? <ReactECharts option={entryTypeTrendsOption} style={{ height: 340 }} />
                                    : <div style={{ color: '#9ca3af', padding: 40, textAlign: 'center' }}>No data</div>}
                            </Section>

                            <Section title={`Top Accounts by ${accountMetric === 'volume' ? 'USD Volume' : 'Entry Count'}`}>
                                <div style={{ marginBottom: 10 }}>
                                    <button onClick={() => setAccountMetric('count')}
                                        style={{ ...pillStyle, ...(accountMetric === 'count' ? pillActive : {}) }}>By Count</button>
                                    <button onClick={() => setAccountMetric('volume')}
                                        style={{ ...pillStyle, ...(accountMetric === 'volume' ? pillActive : {}) }}>By Volume</button>
                                </div>
                                {topAccountsOption
                                    ? <ReactECharts option={topAccountsOption} style={{ height: 400 }} />
                                    : <div style={{ color: '#9ca3af', padding: 40, textAlign: 'center' }}>No data</div>}
                            </Section>
                        </div>

                        {/* ---- Row 2: Region donut + Region x Entry Type stacked bar ---- */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                            <Section title="Region Distribution">
                                {regionDonutOption
                                    ? <ReactECharts option={regionDonutOption} style={{ height: 320 }} />
                                    : <div style={{ color: '#9ca3af', padding: 40, textAlign: 'center' }}>No data</div>}
                            </Section>
                            <Section title="Region × Entry Type">
                                {regionStackedOption
                                    ? <ReactECharts option={regionStackedOption} style={{ height: 320 }} />
                                    : <div style={{ color: '#9ca3af', padding: 40, textAlign: 'center' }}>No data</div>}
                            </Section>
                        </div>

                        {/* ---- Row 3: User Activity + HFM Product ---- */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 20 }}>
                            <Section title="Top Users by Entry Count">
                                {userActivityOption
                                    ? <ReactECharts option={userActivityOption} style={{ height: 320 }} />
                                    : <div style={{ color: '#9ca3af', padding: 40, textAlign: 'center' }}>No data</div>}
                            </Section>
                            <Section title="HFM Product Breakdown">
                                {hfmPieOption
                                    ? <ReactECharts option={hfmPieOption} style={{ height: 320 }} />
                                    : <div style={{ color: '#9ca3af', padding: 40, textAlign: 'center' }}>No data</div>}
                            </Section>
                        </div>

                        {/* ---- Row 4: Account Trends stacked area ---- */}
                        <Section title="Account Trends — Top 5 by USD Volume">
                            {accountTrendsOption
                                ? <ReactECharts option={accountTrendsOption} style={{ height: 360 }} />
                                : <div style={{ color: '#9ca3af', padding: 40, textAlign: 'center' }}>No data</div>}
                        </Section>

                        {/* ---- Row 5: Cross-Attribute Matrix Table ---- */}
                        <Section title="Cross-Attribute Matrix (Region × Entry Type × Account × Period)">
                            {matrixData.length > 0 ? (
                                <>
                                    <div style={{ overflowX: 'auto' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                                            <thead>
                                                {table.getHeaderGroups().map(hg => (
                                                    <tr key={hg.id}>
                                                        {hg.headers.map(header => (
                                                            <th key={header.id}
                                                                onClick={header.column.getToggleSortingHandler()}
                                                                style={{
                                                                    padding: '10px 12px', textAlign: 'left',
                                                                    borderBottom: '2px solid #e5e7eb', cursor: 'pointer',
                                                                    background: '#f9fafb', fontWeight: 600, color: '#374151',
                                                                    whiteSpace: 'nowrap', userSelect: 'none',
                                                                }}>
                                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                                {{ asc: ' ↑', desc: ' ↓' }[header.column.getIsSorted() as string] ?? ''}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </thead>
                                            <tbody>
                                                {table.getRowModel().rows.map(row => (
                                                    <tr key={row.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                                                        {row.getVisibleCells().map(cell => (
                                                            <td key={cell.id} style={{
                                                                padding: '8px 12px', whiteSpace: 'nowrap',
                                                                color: '#4b5563',
                                                            }}>
                                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    {/* Pagination */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                                        <span style={{ fontSize: 12, color: '#6b7280' }}>
                                            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} ({matrixData.length} rows)
                                        </span>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} style={pageBtnStyle}>← Prev</button>
                                            <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} style={pageBtnStyle}>Next →</button>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div style={{ color: '#9ca3af', padding: 40, textAlign: 'center' }}>No data</div>
                            )}
                        </Section>
                    </>
                )}
            </div>
        </div>
    );
};

// -------------------------------------------------------------------
// Inline styles
// -------------------------------------------------------------------

const inputStyle: React.CSSProperties = {
    padding: '6px 10px', borderRadius: 6, border: '1px solid #d1d5db',
    background: '#fff', fontSize: 12, color: '#374151', outline: 'none', minWidth: 100,
};

const pillStyle: React.CSSProperties = {
    padding: '4px 12px', borderRadius: 20, border: '1px solid #d1d5db', background: '#f9fafb',
    fontSize: 12, cursor: 'pointer', marginRight: 6, color: '#6b7280',
};

const pillActive: React.CSSProperties = {
    background: '#5470c6', color: '#fff', borderColor: '#5470c6',
};

const pageBtnStyle: React.CSSProperties = {
    padding: '4px 12px', borderRadius: 6, border: '1px solid #d1d5db', background: '#fff',
    fontSize: 12, cursor: 'pointer', color: '#374151',
};

export default MJEDashboard;
