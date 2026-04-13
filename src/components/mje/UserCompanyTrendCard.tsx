/**
 * User × Company Trend — multi-series line chart.
 * X-axis shows date only (no time).
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchUserCompanyTrend, type MJEFilters, type UserCompanyTrendRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, fmtDate, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    groupBy: 'day' | 'week' | 'month';
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const UserCompanyTrendCard: React.FC<Props> = ({ filters, groupBy, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<UserCompanyTrendRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);
    const rankedCombosRef = useRef<string[]>([]);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchUserCompanyTrend(filters, groupBy, 10, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, groupBy, localGranularity]);

    const option = useMemo(() => {
        if (!data.length) return null;
        
        // Build display name map: user_id -> employee_name (or user_id if not found)
        const userDisplayNames: Record<string, string> = {};
        const userInfo: Record<string, UserCompanyTrendRow> = {};
        data.forEach(r => {
            if (!userDisplayNames[r.user_id]) {
                userDisplayNames[r.user_id] = r.employee_name || r.user_id;
                userInfo[r.user_id] = r;
            }
        });
        
        const combos = [...new Set(data.map(r => `${r.user_id}|||${r.company_name}`))];
        const periods = [...new Set(data.map(r => fmtDate(r.period)))].sort();

        // Compute total journal count per combo for opacity ranking
        const comboTotals: Record<string, number> = {};
        for (const combo of combos) {
            const [uid, cname] = combo.split('|||');
            comboTotals[combo] = data
                .filter(r => r.user_id === uid && r.company_name === cname)
                .reduce((sum, r) => sum + r.journal_count, 0);
        }
        const maxTotal = Math.max(...Object.values(comboTotals), 1);

        // Opacity: highest count → 1.0, lowest → 0.2 (linear scale)
        const getOpacity = (combo: string) => {
            const ratio = comboTotals[combo] / maxTotal;
            return 0.2 + ratio * 0.8; // range [0.2 .. 1.0]
        };

        // Sort combos descending by total so the legend order matches intensity
        const rankedCombos = [...combos]
            .sort((a, b) => comboTotals[b] - comboTotals[a])
            .slice(0, 10);
        rankedCombosRef.current = rankedCombos;
        
        // Create display names for legend and series
        const getComboDisplay = (combo: string) => {
            const [uid, cname] = combo.split('|||');
            const displayName = userDisplayNames[uid] || uid;
            const result = `${displayName} — ${cname}`;
            return result.length > 45 ? result.slice(0, 45) + '…' : result;
        };

        return {
            tooltip: {
                trigger: 'axis' as const,
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 13 },
                formatter: (params: any) => {
                    if (!params || !params.length) return '';
                    const period = params[0].axisValue;
                    let html = `<strong>${period}</strong><br/>`;
                    params.forEach((p: any) => {
                        const combo = rankedCombos.find(c => getComboDisplay(c) === p.seriesName);
                        if (combo) {
                            const [uid] = combo.split('|||');
                            const info = userInfo[uid];
                            const displayName = userDisplayNames[uid] || uid;
                            const empType = info?.employee_type === 'NCR Employee' ? 'NCR Employee' : (info?.employee_type ? 'Accenture' : null);
                            html += `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${p.color};margin-right:5px;"></span>`;
                            html += `<strong>${displayName}</strong>`;
                            if (info?.employee_name && info.employee_name !== uid) {
                                html += ` <span style="color:#64748b">(${uid})</span>`;
                            }
                            if (empType) {
                                const badgeColor = empType === 'NCR Employee' ? '#0369a1' : '#7c3aed';
                                html += ` <span style="background:${badgeColor};color:#fff;padding:1px 5px;border-radius:3px;font-size:9px;">${empType}</span>`;
                            }
                            html += `: ${p.value.toLocaleString()} entries`;
                            if (info?.hr_department) {
                                html += ` | Dept: ${info.hr_department}`;
                            }
                            if (info?.manager_level_03) {
                                html += ` | Mgr: ${info.manager_level_03}`;
                            }
                            html += '<br/>';
                        }
                    });
                    return html;
                },
            },
            legend: { data: rankedCombos.map(c => getComboDisplay(c)), bottom: 0, type: 'scroll' as const, textStyle: { fontSize: 11, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 90 },
            xAxis: { type: 'category' as const, data: periods, axisLabel: { rotate: 30, fontSize: 12, color: '#475569', fontWeight: 700 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journals', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: rankedCombos.map((combo, i) => {
                const [uid, cname] = combo.split('|||');
                const opacity = getOpacity(combo);
                const baseColor = PALETTE_VIVID[i % PALETTE_VIVID.length];
                return {
                    name: getComboDisplay(combo),
                    type: 'line' as const, smooth: true, symbol: 'circle', symbolSize: 7,
                    lineStyle: { width: 1 + opacity * 2.5, opacity },
                    areaStyle: { opacity: opacity * 0.12 },
                    data: periods.map(p => {
                        const row = data.find(r => fmtDate(r.period) === p && r.user_id === uid && r.company_name === cname);
                        return row ? row.journal_count : 0;
                    }),
                    itemStyle: { color: baseColor, opacity },
                    emphasis: { lineStyle: { width: 3.5, opacity: 1 }, itemStyle: { opacity: 1 } },
                    z: Math.round(opacity * 10),
                };
            }),
        };
    }, [data]);

    const handleExportCSV = () => {
        exportToCSV(data, 'user_company_trend', [
            { key: 'period', header: 'Period' },
            { key: 'user_id', header: 'User ID' },
            { key: 'employee_name', header: 'Employee Name' },
            { key: 'employee_type', header: 'Employee Type' },
            { key: 'hr_department', header: 'Department' },
            { key: 'manager_level_03', header: 'Manager' },
            { key: 'company_name', header: 'Company Name' },
            { key: 'journal_count', header: 'Journal Count' },
        ]);
    };

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.seriesIndex !== undefined) {
            const combo = rankedCombosRef.current[params.seriesIndex];
            if (combo) {
                const [uid, company] = combo.split('|||');
                onDrilldown('posterId', uid, { company });
            }
        }
    }, [onDrilldown]);

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'user_company_trend', {
                title: 'Top User × Company Combinations Over Time',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section
            title="Top User × Company Combinations Over Time"
            subtitle="Trend analysis of the most active user-company pairs — useful for detecting concentration risk"
            full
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
                        style={{ height: 400, cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default UserCompanyTrendCard;
