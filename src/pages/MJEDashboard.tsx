/**
 * MJE Analytics Dashboard
 * Interactive dashboard for Manual Journal Entry analysis with
 * KPIs, trend charts, account/region/user/department breakdowns,
 * dollar-threshold analysis, and a cross-attribute matrix table.
 *
 * Counting unit: journal_entry_header_identifier (distinct headers, not rows).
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
    fetchDepartmentBreakdown,
    fetchUserCompanyTrend,
    fetchDollarThresholdByRegion,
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
    type DepartmentRow,
    type UserCompanyTrendRow,
    type DollarThresholdRow,
} from '../services/mjeAnalyticsApi';

// -------------------------------------------------------------------
// Color palettes
// -------------------------------------------------------------------

const PALETTE_VIVID = [
    '#1e3a5f', '#0d9488', '#2563eb', '#b45309', '#0284c7',
    '#7c3aed', '#0f766e', '#be185d', '#1d4ed8', '#a16207',
    '#0891b2', '#6d28d9', '#047857', '#dc2626', '#0369a1',
    '#4338ca', '#15803d', '#9333ea', '#c2410c', '#0e7490',
    '#1e40af', '#059669', '#7e22ce', '#b91c1c', '#155e75',
];

const PALETTE_GRADIENT: [string, string][] = [
    ['#1e3a5f', '#3b82f6'],
    ['#0d9488', '#2dd4bf'],
    ['#2563eb', '#93c5fd'],
    ['#b45309', '#fbbf24'],
    ['#0284c7', '#7dd3fc'],
    ['#7c3aed', '#c4b5fd'],
    ['#0f766e', '#5eead4'],
    ['#be185d', '#f9a8d4'],
    ['#1d4ed8', '#93c5fd'],
    ['#a16207', '#fde68a'],
    ['#0891b2', '#67e8f9'],
    ['#6d28d9', '#c4b5fd'],
    ['#047857', '#6ee7b7'],
    ['#dc2626', '#fca5a5'],
    ['#0369a1', '#7dd3fc'],
    ['#4338ca', '#a5b4fc'],
    ['#15803d', '#86efac'],
    ['#9333ea', '#d8b4fe'],
    ['#c2410c', '#fdba74'],
    ['#0e7490', '#67e8f9'],
    ['#1e40af', '#93c5fd'],
    ['#059669', '#6ee7b7'],
    ['#7e22ce', '#d8b4fe'],
    ['#b91c1c', '#fca5a5'],
    ['#155e75', '#67e8f9'],
];

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

const fmtUSD = (n: number) => {
    if (n == null || isNaN(n)) return '$0';
    const abs = Math.abs(n);
    if (abs >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
    if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toFixed(0)}`;
};

const fmtNum = (n: number) => (n == null || isNaN(n) ? '0' : n.toLocaleString());

// -------------------------------------------------------------------
// Sub-components
// -------------------------------------------------------------------

/** KPI Card with gradient accent and tinted background */
const KPICard: React.FC<{ label: string; value: string; sub?: string; icon: string; accent?: string }> = ({ label, value, sub, icon, accent = '#1e3a5f' }) => (
    <div style={{
        background: `linear-gradient(135deg, ${accent}08 0%, ${accent}03 100%)`,
        borderRadius: 16, padding: '22px 24px', flex: '1 1 180px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.06)', border: '1px solid #e5e7eb',
        display: 'flex', flexDirection: 'column', gap: 6, minWidth: 170,
        borderLeft: `4px solid ${accent}`, transition: 'transform 0.2s, box-shadow 0.2s',
        position: 'relative' as const, overflow: 'hidden',
    }}
    onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-3px)'; (e.currentTarget as HTMLDivElement).style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)'; }}
    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)'; (e.currentTarget as HTMLDivElement).style.boxShadow = '0 2px 8px rgba(0,0,0,0.06)'; }}
    >
        {/* Decorative circle */}
        <div style={{ position: 'absolute', top: -20, right: -20, width: 80, height: 80, borderRadius: '50%', background: `${accent}08` }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ fontSize: 28, lineHeight: 1, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))' }}>{icon}</div>
            <div style={{ fontSize: 11, color: '#6b7280', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8 }}>{label}</div>
        </div>
        <div style={{ fontSize: 30, fontWeight: 800, color: '#111827', lineHeight: 1.1, letterSpacing: -0.5 }}>{value}</div>
        {sub && <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.4, marginTop: 2 }}>{sub}</div>}
    </div>
);

/** Section wrapper with subtle card design and optional subtitle */
const Section: React.FC<{ title: string; subtitle?: string; children: React.ReactNode; style?: React.CSSProperties; full?: boolean }> = ({ title, subtitle, children, style, full }) => (
    <div style={{
        background: '#ffffff', borderRadius: 16, padding: '24px 28px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)',
        border: '1px solid #e8eaed', gridColumn: full ? '1 / -1' : undefined,
        transition: 'box-shadow 0.2s',
        ...style,
    }}>
        <div style={{ marginBottom: 18 }}>
            <h3 style={{
                margin: 0, fontSize: 15, fontWeight: 700, color: '#1e293b',
                display: 'flex', alignItems: 'center', gap: 8,
            }}>
                <span style={{ width: 4, height: 20, borderRadius: 3, background: 'linear-gradient(180deg, #1e3a5f, #0d9488)', display: 'inline-block' }} />
                {title}
            </h3>
            {subtitle && <p style={{ margin: '4px 0 0 12px', fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>{subtitle}</p>}
        </div>
        {children}
    </div>
);

/** Loading spinner */
const Spinner: React.FC = () => (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 60 }}>
        <div style={{
            width: 40, height: 40, border: '3px solid #e5e7eb', borderTopColor: '#1e3a5f',
            borderRadius: '50%', animation: 'spin 0.8s linear infinite',
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
);

/** No-data placeholder */
const NoData: React.FC = () => (
    <div style={{ color: '#94a3b8', padding: 48, textAlign: 'center', fontSize: 14, fontStyle: 'italic' }}>No data available</div>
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

    // --- Data state (existing) ---
    const [loading, setLoading] = useState(true);
    const [kpiData, setKpiData] = useState<{ summary: KPISummary; byPeriod: PeriodKPI[] } | null>(null);
    const [topAccounts, setTopAccounts] = useState<TopAccountRow[]>([]);
    const [entryTypeTrends, setEntryTypeTrends] = useState<EntryTypeTrendRow[]>([]);
    const [regionData, setRegionData] = useState<{ breakdown: RegionRow[]; byEntryType: RegionByEntryTypeRow[] } | null>(null);
    const [userActivity, setUserActivity] = useState<UserActivityRow[]>([]);
    const [hfmProducts, setHfmProducts] = useState<HFMProductRow[]>([]);
    const [accountTrends, setAccountTrends] = useState<AccountTrendRow[]>([]);
    const [matrixData, setMatrixData] = useState<Record<string, any>[]>([]);

    // --- Data state (new) ---
    const [departmentData, setDepartmentData] = useState<DepartmentRow[]>([]);
    const [userCompanyTrend, setUserCompanyTrend] = useState<UserCompanyTrendRow[]>([]);
    const [dollarThreshold, setDollarThreshold] = useState<DollarThresholdRow[]>([]);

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
            const results = await Promise.allSettled([
                fetchKPIs(filters),
                fetchTopAccounts(filters, 20, accountMetric),
                fetchEntryTypeTrends(filters, groupBy),
                fetchRegionBreakdown(filters),
                fetchUserActivity(filters, 20),
                fetchHFMProducts(filters),
                fetchAccountTrends(filters, groupBy),
                fetchMatrix(filters, ['region', 'entryType', 'account', 'period'], 200),
                fetchDepartmentBreakdown(filters, 30),
                fetchUserCompanyTrend(filters, groupBy, 10),
                fetchDollarThresholdByRegion(filters),
            ]);

            // Helper to safely extract fulfilled values
            const val = <T,>(r: PromiseSettledResult<T>): T | undefined =>
                r.status === 'fulfilled' ? r.value : undefined;

            const kpis = val(results[0]);
            if (kpis) setKpiData(kpis);
            const accounts = val(results[1]);
            if (accounts) setTopAccounts(accounts);
            const etTrends = val(results[2]);
            if (etTrends) setEntryTypeTrends(etTrends);
            const regions = val(results[3]);
            if (regions) setRegionData(regions);
            const users = val(results[4]);
            if (users) setUserActivity(users);
            const hfm = val(results[5]);
            if (hfm) setHfmProducts(hfm);
            const acctTrends = val(results[6]);
            if (acctTrends) setAccountTrends(acctTrends);
            const matrix = val(results[7]);
            if (matrix) setMatrixData(matrix.data);
            const depts = val(results[8]);
            if (depts) setDepartmentData(depts);
            const ucTrend = val(results[9]);
            if (ucTrend) setUserCompanyTrend(ucTrend);
            const dollarThr = val(results[10]);
            if (dollarThr) setDollarThreshold(dollarThr);

            // Log any failed API calls without breaking the dashboard
            results.forEach((r, i) => {
                if (r.status === 'rejected') {
                    console.warn(`Dashboard API call [${i}] failed:`, r.reason);
                }
            });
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
    // ECharts option builders — EXISTING (enhanced styling)
    // ===============================================================

    /** Entry Type Trends — multi-series line chart */
    const entryTypeTrendsOption = useMemo(() => {
        if (!entryTypeTrends.length) return null;
        const types = [...new Set(entryTypeTrends.map(r => r.entry_type))];
        const periods = [...new Set(entryTypeTrends.map(r => r.period))].sort();
        return {
            tooltip: { trigger: 'axis' as const, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: types, bottom: 0, textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 80 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 12, color: '#475569', fontWeight: 700 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            dataZoom: [{ type: 'inside' as const, start: 0, end: 100 }, { type: 'slider' as const, height: 20, bottom: 28, borderColor: '#e2e8f0', fillerColor: 'rgba(37,99,235,0.08)', handleStyle: { color: '#2563eb' } }],
            animationDuration: 800,
            animationEasing: 'cubicInOut' as const,
            series: types.map((t, i) => ({
                name: t,
                type: 'line' as const,
                smooth: true,
                symbol: 'circle',
                symbolSize: 7,
                lineStyle: { width: 2.5 },
                data: periods.map(p => {
                    const row = entryTypeTrends.find(r => r.period === p && r.entry_type === t);
                    return row ? row.entry_count : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] },
                areaStyle: { opacity: 0.08 },
            })),
        };
    }, [entryTypeTrends]);

    /** Top Accounts — horizontal bar */
    const topAccountsOption = useMemo(() => {
        if (!topAccounts.length) return null;
        const sorted = [...topAccounts].reverse();
        const valKey = accountMetric === 'volume' ? 'usd_volume' : 'entry_count';
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            grid: { left: 220, right: 60, top: 10, bottom: 20 },
            xAxis: { type: 'value' as const, name: accountMetric === 'volume' ? 'USD Volume' : 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            yAxis: {
                type: 'category' as const,
                data: sorted.map(r => r.account?.length > 30 ? r.account.slice(0, 30) + '…' : r.account),
                axisLabel: { fontSize: 12, color: '#334155', fontWeight: 500 as const },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => ({
                    value: Number(r[valKey]),
                    itemStyle: {
                        color: {
                            type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0,
                            colorStops: [
                                { offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] },
                                { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] },
                            ],
                        },
                        borderRadius: [0, 4, 4, 0],
                    },
                })),
                barMaxWidth: 22,
                label: { show: true, position: 'right' as const, formatter: (p: any) => accountMetric === 'volume' ? fmtUSD(p.value) : fmtNum(p.value), fontSize: 11, color: '#475569' },
            }],
        };
    }, [topAccounts, accountMetric]);

    /** Region donut */
    const regionDonutOption = useMemo(() => {
        if (!regionData?.breakdown.length) return null;
        return {
            tooltip: { trigger: 'item' as const, formatter: '{b}: {c} entries ({d}%)', backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { orient: 'vertical' as const, right: 10, top: 'center' as const, textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 } },
            series: [{
                type: 'pie' as const,
                radius: ['42%', '72%'],
                center: ['38%', '50%'],
                avoidLabelOverlap: true,
                itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 3 },
                label: { show: true, fontSize: 11, color: '#475569', formatter: '{b}\n{d}%' },
                labelLine: { length: 15, length2: 10 },
                emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' as const }, scaleSize: 8 },
                data: regionData.breakdown.map((r, i) => ({
                    name: r.region, value: r.entry_count, itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] },
                })),
            }],
        };
    }, [regionData]);

    /** User Activity — bar chart */
    const userActivityOption = useMemo(() => {
        if (!userActivity.length) return null;
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            grid: { left: 80, right: 40, top: 30, bottom: 60 },
            xAxis: { type: 'category' as const, data: userActivity.map(r => r.user_id), axisLabel: { rotate: 45, fontSize: 11, color: '#334155', fontWeight: 500 as const }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: [{
                type: 'bar' as const,
                data: userActivity.map((r, i) => ({
                    value: r.entry_count,
                    itemStyle: {
                        color: {
                            type: 'linear' as const, x: 0, y: 0, x2: 0, y2: 1,
                            colorStops: [
                                { offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] },
                                { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] },
                            ],
                        },
                        borderRadius: [4, 4, 0, 0],
                    },
                })),
                barMaxWidth: 32,
                label: { show: true, position: 'top' as const, fontSize: 10, color: '#64748b', formatter: '{c}' },
            }],
        };
    }, [userActivity]);

    /** HFM Product — horizontal bar (sorted descending) */
    const hfmBarOption = useMemo(() => {
        if (!hfmProducts.length) return null;
        const sorted = [...hfmProducts].sort((a, b) => a.entry_count - b.entry_count); // ascending for horizontal (top = highest)
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            grid: { left: 200, right: 80, top: 10, bottom: 20 },
            xAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            yAxis: {
                type: 'category' as const,
                data: sorted.map(r => r.hfm_product?.length > 28 ? r.hfm_product.slice(0, 28) + '…' : r.hfm_product),
                axisLabel: { fontSize: 12, color: '#334155', fontWeight: 500 as const },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => ({
                    value: r.entry_count,
                    itemStyle: {
                        color: {
                            type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0,
                            colorStops: [
                                { offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] },
                                { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] },
                            ],
                        },
                        borderRadius: [0, 6, 6, 0],
                    },
                })),
                barMaxWidth: 22,
                label: { show: true, position: 'right' as const, formatter: '{c}', fontSize: 11, color: '#475569' },
            }],
        };
    }, [hfmProducts]);

    /** Account trends — stacked area (top 5) */
    const accountTrendsOption = useMemo(() => {
        if (!accountTrends.length) return null;
        const accountTotals: Record<string, number> = {};
        accountTrends.forEach(r => { accountTotals[r.account] = (accountTotals[r.account] || 0) + Number(r.usd_volume); });
        const top5 = Object.entries(accountTotals).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e[0]);
        const periods = [...new Set(accountTrends.map(r => r.period))].sort();
        return {
            tooltip: { trigger: 'axis' as const, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: top5.map(a => a.length > 30 ? a.slice(0, 30) + '…' : a), bottom: 0, textStyle: { fontSize: 11, color: '#475569', fontWeight: 500 } },
            grid: { left: 80, right: 30, top: 20, bottom: 85 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 12, color: '#475569', fontWeight: 700 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'USD Volume', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { formatter: (v: number) => fmtUSD(v), color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            dataZoom: [{ type: 'inside' as const, start: 0, end: 100 }, { type: 'slider' as const, height: 20, bottom: 28, borderColor: '#e2e8f0', fillerColor: 'rgba(37,99,235,0.08)', handleStyle: { color: '#2563eb' } }],
            animationDuration: 800,
            series: top5.map((acct, i) => ({
                name: acct.length > 30 ? acct.slice(0, 30) + '…' : acct,
                type: 'line' as const,
                stack: 'vol',
                areaStyle: { opacity: 0.35 },
                smooth: true,
                symbol: 'circle',
                symbolSize: 6,
                data: periods.map(p => {
                    const row = accountTrends.find(r => r.period === p && r.account === acct);
                    return row ? Number(row.usd_volume) : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] },
            })),
        };
    }, [accountTrends]);

    // ===============================================================
    // NEW ECharts options
    // ===============================================================

    /** Department Breakdown — full-width horizontal stacked bar */
    const departmentOption = useMemo(() => {
        if (!departmentData.length) return null;
        const sorted = [...departmentData].sort((a, b) => a.entry_count - b.entry_count); // ascending for horizontal bar (bottom-up)
        const top = sorted.slice(-20); // show top 20
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            grid: { left: 240, right: 80, top: 20, bottom: 20 },
            xAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            yAxis: {
                type: 'category' as const,
                data: top.map(r => r.department?.length > 35 ? r.department.slice(0, 35) + '…' : r.department),
                axisLabel: { fontSize: 12, color: '#334155', fontWeight: 500 as const },
            },
            series: [{
                type: 'bar' as const,
                data: top.map((r, i) => ({
                    value: r.entry_count,
                    itemStyle: {
                        color: {
                            type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0,
                            colorStops: [
                                { offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] },
                                { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] },
                            ],
                        },
                        borderRadius: [0, 6, 6, 0],
                    },
                })),
                barMaxWidth: 22,
                label: { show: true, position: 'right' as const, formatter: '{c}', fontSize: 11, color: '#475569' },
            }],
        };
    }, [departmentData]);

    /** Entries by Region — full-width stacked bar (region as category, colored by entry type) */
    const entriesByRegionOption = useMemo(() => {
        if (!regionData?.byEntryType.length) return null;
        const regions = [...new Set(regionData.byEntryType.map(r => r.region))];
        const types = [...new Set(regionData.byEntryType.map(r => r.entry_type))];
        // sum per region for sorting
        const regionTotals: Record<string, number> = {};
        regionData.byEntryType.forEach(r => { regionTotals[r.region] = (regionTotals[r.region] || 0) + r.entry_count; });
        const sortedRegions = [...regions].sort((a, b) => (regionTotals[b] || 0) - (regionTotals[a] || 0));
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: types, bottom: 0, textStyle: { fontSize: 12, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 70 },
            xAxis: { type: 'category' as const, data: sortedRegions, axisLabel: { rotate: 15, fontSize: 13, color: '#334155', fontWeight: 600 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: types.map((t, i) => ({
                name: t,
                type: 'bar' as const,
                stack: 'entries',
                emphasis: { focus: 'series' as const },
                data: sortedRegions.map(reg => {
                    const row = regionData.byEntryType.find(r => r.region === reg && r.entry_type === t);
                    return row ? row.entry_count : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length], borderRadius: i === types.length - 1 ? [4, 4, 0, 0] : 0 },
            })),
        };
    }, [regionData]);

    /** Top 10 Users — full-width horizontal bar */
    // const topUsersFullOption = useMemo(() => {
    //     if (!userActivity.length) return null;
    //     const top10 = userActivity.slice(0, 10).reverse(); // ascending for horizontal
    //     return {
    //         tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
    //         grid: { left: 130, right: 80, top: 20, bottom: 20 },
    //         xAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
    //         yAxis: {
    //             type: 'category' as const,
    //             data: top10.map(r => r.user_id),
    //             axisLabel: { fontSize: 13, color: '#334155', fontWeight: 600 as const },
    //         },
    //         series: [{
    //             type: 'bar' as const,
    //             data: top10.map((r, i) => ({
    //                 value: r.entry_count,
    //                 itemStyle: {
    //                     color: {
    //                         type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0,
    //                         colorStops: [
    //                             { offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] },
    //                             { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] },
    //                         ],
    //                     },
    //                     borderRadius: [0, 6, 6, 0],
    //                 },
    //             })),
    //             barMaxWidth: 24,
    //             label: { show: true, position: 'right' as const, formatter: '{c}', fontSize: 12, color: '#334155', fontWeight: 600 },
    //         }],
    //     };
    // }, [userActivity]);

    /** User × Company Trend — heatmap-style line chart */
    const userCompanyTrendOption = useMemo(() => {
        if (!userCompanyTrend.length) return null;
        const combos = [...new Set(userCompanyTrend.map(r => `${r.user_id} — ${r.company_name}`))];
        const periods = [...new Set(userCompanyTrend.map(r => r.period))].sort();
        return {
            tooltip: { trigger: 'axis' as const, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: combos.slice(0, 10).map(c => c.length > 40 ? c.slice(0, 40) + '…' : c), bottom: 0, type: 'scroll' as const, textStyle: { fontSize: 11, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 90 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 12, color: '#475569', fontWeight: 700 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: combos.slice(0, 10).map((combo, i) => {
                const [uid, cname] = combo.split(' — ');
                return {
                    name: combo.length > 40 ? combo.slice(0, 40) + '…' : combo,
                    type: 'line' as const,
                    smooth: true,
                    symbol: 'circle',
                    symbolSize: 7,
                    lineStyle: { width: 2.5 },
                    data: periods.map(p => {
                        const row = userCompanyTrend.find(r => r.period === p && r.user_id === uid && r.company_name === cname);
                        return row ? row.entry_count : 0;
                    }),
                    itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] },
                };
            }),
        };
    }, [userCompanyTrend]);

    /** Dollar Threshold × Region — grouped bar chart */
    const dollarThresholdOption = useMemo(() => {
        if (!dollarThreshold.length) return null;
        const regions = [...new Set(dollarThreshold.map(r => r.region))];
        const bucketOrder = [
            'Under $500', '$500 - $1,000', '$1,000 - $5,000', '$5,000 - $10,000',
            '$10,000 - $100,000', '$100,000 - $1,000,000', 'Over $1,000,000',
        ];
        const buckets = bucketOrder.filter(b => dollarThreshold.some(r => r.dollar_bucket === b));
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: buckets, bottom: 0, type: 'scroll' as const, textStyle: { fontSize: 11, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 85 },
            xAxis: { type: 'category' as const, data: regions, axisLabel: { rotate: 15, fontSize: 13, color: '#334155', fontWeight: 600 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: buckets.map((bucket, i) => ({
                name: bucket,
                type: 'bar' as const,
                data: regions.map(reg => {
                    const row = dollarThreshold.find(r => r.region === reg && r.dollar_bucket === bucket);
                    return row ? row.entry_count : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length], borderRadius: [3, 3, 0, 0] },
            })),
        };
    }, [dollarThreshold]);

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
                    const raw = info.getValue();
                    const isNumericCol = key.includes('usd') || key.includes('debit') || key.includes('credit') || key === 'entry_count';
                    const num = isNumericCol ? Number(raw) : NaN;
                    if (!isNaN(num) && isNumericCol) {
                        if (key.includes('usd') || key.includes('debit') || key.includes('credit')) return fmtUSD(num);
                        return fmtNum(num);
                    }
                    if (typeof raw === 'number') return fmtNum(raw);
                    return raw ?? '—';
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
        <div style={{ height: '100vh', overflowY: 'auto', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)' }}>
            {/* Top bar */}
            <div style={{
                background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)',
                padding: '14px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                position: 'sticky', top: 0, zIndex: 50, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <button onClick={() => navigate('/')} style={{
                        background: 'rgba(255,255,255,0.15)', border: 'none', cursor: 'pointer', fontSize: 18,
                        padding: '6px 10px', borderRadius: 8, color: '#fff', transition: 'background 0.15s',
                    }} title="Back to Chat"
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'; }}
                    >←</button>
                    <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#ffffff', letterSpacing: -0.3 }}>
                        📊 MJE Analytics Dashboard
                    </h1>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>
                        Manual Journal Entry Trend Analysis
                    </div>
                    {!loading && <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', fontWeight: 400 }}>Last loaded: {new Date().toLocaleTimeString()}</div>}
                </div>
            </div>

            <div style={{ width: '100%', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 22 }}>

                {/* ---- Filters bar ---- */}
                <div style={{
                    background: '#ffffff', borderRadius: 16, padding: '18px 24px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.05)', border: '1px solid #e5e7eb',
                    display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center',
                }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 16 }}>🔍</span> Filters
                        {Object.values(filters).filter(Boolean).length > 0 && (
                            <span style={{
                                background: '#6366f1', color: '#fff', borderRadius: 10,
                                padding: '1px 8px', fontSize: 10, fontWeight: 700, marginLeft: 2,
                            }}>{Object.values(filters).filter(Boolean).length} active</span>
                        )}
                    </span>

                    {/* Date range */}
                    <input type="date" value={filters.dateFrom || ''} onChange={e => updateFilter('dateFrom', e.target.value)}
                        style={inputStyle} title="From date" />
                    <span style={{ color: '#94a3b8', fontSize: 13 }}>–</span>
                    <input type="date" value={filters.dateTo || ''} onChange={e => updateFilter('dateTo', e.target.value)}
                        style={inputStyle} title="To date" />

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
                        padding: '7px 16px', borderRadius: 8, border: '1px solid #d1d5db', background: '#f8fafc',
                        cursor: 'pointer', fontSize: 12, color: '#64748b', fontWeight: 600, transition: 'all 0.15s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#e2e8f0'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = '#f8fafc'; }}
                    >✕ Clear</button>
                </div>

                {loading ? <Spinner /> : (
                    <>
                        {/* ---- KPI Cards ---- */}
                        {kpiData && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                                <KPICard icon="📊" label="Total Journal Entries" value={fmtNum(kpiData.summary.total_entries)} accent="#6366f1" />
                                <KPICard icon="💰" label="USD Volume" value={fmtUSD(Number(kpiData.summary.total_usd_volume))}
                                    sub={`↑ ${fmtUSD(Number(kpiData.summary.total_debits_usd))} debits  ↓ ${fmtUSD(Number(kpiData.summary.total_credits_usd))} credits`}
                                    accent="#22c55e" />
                                <KPICard icon="👤" label="Unique Users" value={fmtNum(kpiData.summary.unique_users)} accent="#f59e0b" />
                                <KPICard icon="🏦" label="Accounts" value={fmtNum(kpiData.summary.unique_accounts)} accent="#06b6d4" />
                                <KPICard icon="🌍" label="Regions" value={fmtNum(kpiData.summary.unique_regions)} accent="#8b5cf6" />
                                <KPICard icon="🏷️" label="Entry Types" value={fmtNum(kpiData.summary.unique_entry_types)} accent="#ef4444" />
                                <KPICard icon="💱" label="Currencies" value={fmtNum(kpiData.summary.unique_currencies)} accent="#14b8a6" />
                            </div>
                        )}

                        {/* Period breakdown tags */}
                        {kpiData && kpiData.byPeriod.length > 0 && (
                            <div style={{
                                background: '#ffffff', borderRadius: 12, padding: '14px 20px',
                                border: '1px solid #e8eaed', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center',
                            }}>
                                <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginRight: 4 }}>📅 By Period:</span>
                                {kpiData.byPeriod.map(p => (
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

                        {/* ---- Full-width Entries by Region stacked bar ---- */}
                        <Section title="📍 Journal Entries by Region" subtitle="Stacked by GL account type — each bar shows total distinct journal entries per region" full>
                            {entriesByRegionOption
                                ? <ReactECharts option={entriesByRegionOption} style={{ height: 380 }} />
                                : <NoData />}
                        </Section>

                        {/* ---- Dollar Threshold × Region (2nd visual) ---- */}
                        <Section title="💵 Dollar Threshold Buckets by Region" subtitle="Distribution of journal entry USD amounts across threshold tiers, broken down by region" full>
                            {dollarThresholdOption
                                ? <ReactECharts option={dollarThresholdOption} style={{ height: 420 }} />
                                : <NoData />}
                        </Section>

                        {/* ---- Top 10 Users (commented out) ----
                        <Section title="👤 Top 10 Users by Journal Entry Count" subtitle="QuicklookID users ranked by distinct journal entries posted" full>
                            {topUsersFullOption
                                ? <ReactECharts option={topUsersFullOption} style={{ height: 380 }} />
                                : <NoData />}
                        </Section>
                        ---- */}

                        {/* ---- Full-width Department Breakdown ---- */}
                        <Section title="🏢 Journal Entries by Department" subtitle="Department Level 5 breakdown — top departments by distinct journal entry count" full>
                            {departmentOption
                                ? <ReactECharts option={departmentOption} style={{ height: Math.max(400, departmentData.length * 25) }} />
                                : <NoData />}
                        </Section>

                        {/* ---- Row: Region donut + Top Accounts ---- */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
                            <Section title="🌍 Region Distribution">
                                {regionDonutOption
                                    ? <ReactECharts option={regionDonutOption} style={{ height: 340 }} />
                                    : <NoData />}
                            </Section>

                            <Section title={`🏦 Top Accounts by ${accountMetric === 'volume' ? 'USD Volume' : 'Entry Count'}`}>
                                <div style={{ marginBottom: 10 }}>
                                    <button onClick={() => setAccountMetric('count')}
                                        style={{ ...pillStyle, ...(accountMetric === 'count' ? pillActive : {}) }}>By Count</button>
                                    <button onClick={() => setAccountMetric('volume')}
                                        style={{ ...pillStyle, ...(accountMetric === 'volume' ? pillActive : {}) }}>By Volume</button>
                                </div>
                                {topAccountsOption
                                    ? <ReactECharts option={topAccountsOption} style={{ height: 400 }} />
                                    : <NoData />}
                            </Section>
                        </div>

                        {/* ---- Entry Type Trends (full width) ---- */}
                        <Section title="📈 Entry Type Trends Over Time" full>
                            {entryTypeTrendsOption
                                ? <ReactECharts option={entryTypeTrendsOption} style={{ height: 380 }} />
                                : <NoData />}
                        </Section>

                        {/* ---- User Activity (full width) ---- */}
                        <Section title="👥 User Activity — Top 20" full>
                            {userActivityOption
                                ? <ReactECharts option={userActivityOption} style={{ height: 380 }} />
                                : <NoData />}
                        </Section>

                        {/* ---- HFM Product (full width, horizontal bar) ---- */}
                        <Section title="📦 HFM Product Breakdown" full>
                            {hfmBarOption
                                ? <ReactECharts option={hfmBarOption} style={{ height: Math.max(300, hfmProducts.length * 32) }} />
                                : <NoData />}
                        </Section>

                        {/* ---- Account Trends ---- */}
                        <Section title="💹 Account Trends — Top 5 by USD Volume" full>
                            {accountTrendsOption
                                ? <ReactECharts option={accountTrendsOption} style={{ height: 380 }} />
                                : <NoData />}
                        </Section>

                        {/* ---- NEW: User × Company Trend ---- */}
                        <Section title="🔗 Top User × Company Combinations Over Time" subtitle="Trend analysis of the most active user-company pairs — useful for detecting concentration risk" full>
                            {userCompanyTrendOption
                                ? <ReactECharts option={userCompanyTrendOption} style={{ height: 400 }} />
                                : <NoData />}
                        </Section>

                        {/* ---- Cross-Attribute Matrix Table ---- */}
                        <Section title="📋 Cross-Attribute Matrix (Region × Entry Type × Account × Period)" full>
                            {matrixData.length > 0 ? (
                                <>
                                    <div style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                                            <thead>
                                                {table.getHeaderGroups().map(hg => (
                                                    <tr key={hg.id}>
                                                        {hg.headers.map(header => (
                                                            <th key={header.id}
                                                                onClick={header.column.getToggleSortingHandler()}
                                                                style={{
                                                                    padding: '11px 14px', textAlign: 'left',
                                                                    borderBottom: '2px solid #e2e8f0', cursor: 'pointer',
                                                                    background: '#f8fafc', fontWeight: 700, color: '#334155',
                                                                    whiteSpace: 'nowrap', userSelect: 'none', fontSize: 12,
                                                                }}>
                                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                                {{ asc: ' ↑', desc: ' ↓' }[header.column.getIsSorted() as string] ?? ''}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </thead>
                                            <tbody>
                                                {table.getRowModel().rows.map((row, idx) => (
                                                    <tr key={row.id} style={{
                                                        borderBottom: '1px solid #f1f5f9',
                                                        background: idx % 2 === 0 ? '#ffffff' : '#fafbfc',
                                                        transition: 'background 0.1s',
                                                    }}
                                                    onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.background = '#f0f4ff'; }}
                                                    onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.background = idx % 2 === 0 ? '#ffffff' : '#fafbfc'; }}
                                                    >
                                                        {row.getVisibleCells().map(cell => (
                                                            <td key={cell.id} style={{
                                                                padding: '9px 14px', whiteSpace: 'nowrap',
                                                                color: '#475569', fontSize: 12,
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
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                                        <span style={{ fontSize: 12, color: '#64748b' }}>
                                            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} ({matrixData.length} rows)
                                        </span>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} style={pageBtnStyle}>← Prev</button>
                                            <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} style={pageBtnStyle}>Next →</button>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <NoData />
                            )}
                        </Section>

                        {/* Bottom spacer */}
                        <div style={{ height: 40 }} />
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
    padding: '7px 12px', borderRadius: 8, border: '1px solid #d1d5db',
    background: '#ffffff', fontSize: 12, color: '#374151', outline: 'none', minWidth: 110,
    transition: 'border-color 0.15s, box-shadow 0.15s',
};

const pillStyle: React.CSSProperties = {
    padding: '5px 14px', borderRadius: 20, border: '1px solid #d1d5db', background: '#f8fafc',
    fontSize: 12, cursor: 'pointer', marginRight: 6, color: '#64748b', fontWeight: 600,
    transition: 'all 0.15s',
};

const pillActive: React.CSSProperties = {
    background: '#1e3a5f', color: '#fff', borderColor: '#1e3a5f',
};

const pageBtnStyle: React.CSSProperties = {
    padding: '5px 14px', borderRadius: 8, border: '1px solid #d1d5db', background: '#ffffff',
    fontSize: 12, cursor: 'pointer', color: '#374151', fontWeight: 500, transition: 'all 0.15s',
};

export default MJEDashboard;
