/**
 * User Activity — bar chart (Top 20 users).
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchUserActivity, type MJEFilters, type UserActivityRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const PAGE_SIZE = 10;

const UserActivityCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<UserActivityRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);
    const [page, setPage] = useState(0);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    // Reset page when filters change
    useEffect(() => setPage(0), [filters, localGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        // Fetch ALL users (limit=0) so total matches KPI, includes "(Unknown)" for NULL poster_id
        fetchUserActivity(filters, 0, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const totalPages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
    const pageData = useMemo(() => data.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [data, page]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.dataIndex !== undefined) {
            const row = pageData[params.dataIndex];
            if (row) {
                onDrilldown('userId', row.user_id);
            }
        }
    }, [onDrilldown, pageData]);

    const option = useMemo(() => {
        if (!pageData.length) return null;
        return {
            tooltip: {
                trigger: 'axis' as const,
                axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 13 },
                formatter: (params: any) => {
                    const row = pageData[params[0].dataIndex];
                    const isUnknown = row.user_id === '(Unknown)';
                    const displayName = row.employee_name || row.user_id;
                    const empType = row.employee_type === 'NCR Employee' ? 'NCR Employee' : (row.employee_type ? 'Accenture' : null);
                    let html = `<strong>${displayName}</strong>`;
                    if (!isUnknown && row.employee_name && row.user_id !== row.employee_name) {
                        html += ` <span style="color:#64748b">(${row.user_id})</span>`;
                    }
                    if (isUnknown) {
                        html += ` <span style="background:#ef4444;color:#fff;padding:1px 6px;border-radius:4px;font-size:10px;margin-left:4px;">Missing Poster ID</span>`;
                    } else if (empType) {
                        const badgeColor = empType === 'NCR Employee' ? '#0369a1' : '#7c3aed';
                        html += ` <span style="background:${badgeColor};color:#fff;padding:1px 6px;border-radius:4px;font-size:10px;margin-left:4px;">${empType}</span>`;
                    }
                    html += `<br/>Journals: <strong>${row.journal_count.toLocaleString()}</strong>`;
                    html += `<br/>USD Volume: <strong>$${row.usd_volume.toLocaleString()}</strong>`;
                    if (row.hr_department && !isUnknown) {
                        html += `<br/>Department: ${row.hr_department}`;
                    }
                    if (row.manager_level_03 && !isUnknown) {
                        html += `<br/>Manager: ${row.manager_level_03}`;
                    }
                    return html;
                },
            },
            grid: { left: 80, right: 40, top: 30, bottom: 60 },
            xAxis: { type: 'category' as const, data: pageData.map(r => r.employee_name || r.user_id), axisLabel: { rotate: 45, fontSize: 11, color: '#334155', fontWeight: 500 as const }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journals', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: [{
                type: 'bar' as const,
                data: pageData.map((r, i) => {
                    const isUnknown = r.user_id === '(Unknown)';
                    return {
                        value: r.journal_count,
                        itemStyle: {
                            color: isUnknown
                                ? { type: 'linear' as const, x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#f87171' }, { offset: 1, color: '#dc2626' }] }
                                : { type: 'linear' as const, x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] }, { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] }] },
                            borderRadius: [4, 4, 0, 0],
                        },
                    };
                }),
                barMaxWidth: 32,
                label: { show: true, position: 'top' as const, fontSize: 10, color: '#64748b', formatter: '{c}' },
            }],
        };
    }, [pageData]);

    const handleExportCSV = () => {
        exportToCSV(data, 'user_activity_top10', [
            { key: 'user_id', header: 'User ID' },
            { key: 'employee_name', header: 'Employee Name' },
            { key: 'employee_type', header: 'Employee Type' },
            { key: 'hr_department', header: 'Department' },
            { key: 'manager_level_03', header: 'Manager' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
            { key: 'unique_accounts', header: 'Unique Accounts' },
            { key: 'unique_regions', header: 'Unique Regions' },
            { key: 'unique_entry_types', header: 'Unique Entry Types' },
            { key: 'active_periods', header: 'Active Periods' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'user_activity_top10', {
                title: 'User Activity — Top 10',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section
            title={`User Activity (${data.length} total)`}
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <GranularityToggle value={localGranularity} onChange={setLocalGranularity} />
                    <CardExportMenu
                        onExportCSV={handleExportCSV}
                        onExportPDF={handleExportPDF}
                        disabled={loading || !data.length}
                    />
                </div>
            }
        >
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts
                        option={option}
                        style={{ height: 380, cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
            {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 8, paddingBottom: 4 }}>
                    <button
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        disabled={page === 0}
                        style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid #cbd5e1', background: page === 0 ? '#f1f5f9' : '#fff', color: page === 0 ? '#94a3b8' : '#334155', cursor: page === 0 ? 'default' : 'pointer', fontSize: 13, fontWeight: 500 }}
                    >
                        ◀ Prev
                    </button>
                    <span style={{ fontSize: 13, color: '#475569', fontWeight: 500 }}>
                        Page {page + 1} of {totalPages}
                    </span>
                    <button
                        onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                        disabled={page >= totalPages - 1}
                        style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid #cbd5e1', background: page >= totalPages - 1 ? '#f1f5f9' : '#fff', color: page >= totalPages - 1 ? '#94a3b8' : '#334155', cursor: page >= totalPages - 1 ? 'default' : 'pointer', fontSize: 13, fontWeight: 500 }}
                    >
                        Next ▶
                    </button>
                </div>
            )}
        </Section>
    );
};

export default UserActivityCard;
