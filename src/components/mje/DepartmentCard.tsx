/**
 * Department Breakdown — horizontal bar chart.
 * Supports switching between department hierarchy levels 3, 4, and 5.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchDepartmentBreakdown, type MJEFilters, type DepartmentRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT, pillStyle, pillActive, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

type DeptLevel = 3 | 4 | 5;

const LEVEL_LABELS: Record<DeptLevel, string> = {
    3: 'Level 3',
    4: 'Level 4',
    5: 'Level 5',
};

const DepartmentCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<DepartmentRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [deptLevel, setDeptLevel] = useState<DeptLevel>(4);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);
    const sortedDataRef = useRef<DepartmentRow[]>([]);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchDepartmentBreakdown(filters, 30, localGranularity, deptLevel)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity, deptLevel]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.name) {
            // Get the full department name from the sorted data
            const fullDept = sortedDataRef.current.find(
                r => r.department === params.name || r.department?.startsWith(params.name.replace('…', ''))
            );
            onDrilldown('department', fullDept?.department || params.name);
        }
    }, [onDrilldown]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const sorted = [...data].sort((a, b) => a.entry_count - b.entry_count);
        const top = sorted.slice(-20);
        sortedDataRef.current = top;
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
                        color: { type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] }, { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] }] },
                        borderRadius: [0, 6, 6, 0],
                    },
                })),
                barMaxWidth: 22,
                label: { show: true, position: 'right' as const, formatter: '{c}', fontSize: 11, color: '#475569' },
            }],
        };
    }, [data]);

    const handleExportCSV = () => {
        exportToCSV(data, `department_breakdown_level${deptLevel}`, [
            { key: 'department', header: 'Department' },
            { key: 'entry_count', header: 'Entry Count' },
            { key: 'usd_volume', header: 'USD Volume' },
            { key: 'unique_users', header: 'Unique Users' },
            { key: 'unique_regions', header: 'Unique Regions' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, `department_breakdown_level${deptLevel}`, {
                title: `Journal Entries by Department - ${LEVEL_LABELS[deptLevel]}`,
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section 
            title="Journal Entries by Department" 
            subtitle={`Department ${LEVEL_LABELS[deptLevel]} breakdown — top departments by distinct journal entry count`} 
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
            <div style={{ marginBottom: 10 }}>
                {([3, 4, 5] as DeptLevel[]).map(lvl => (
                    <button key={lvl} onClick={() => setDeptLevel(lvl)} style={{ ...pillStyle, ...(deptLevel === lvl ? pillActive : {}) }}>
                        {LEVEL_LABELS[lvl]}
                    </button>
                ))}
            </div>
            <div ref={chartRef}>
                {loading ? <Spinner /> : option ? (
                    <ReactECharts
                        option={option}
                        style={{ height: Math.max(400, data.length * 25), cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default DepartmentCard;
