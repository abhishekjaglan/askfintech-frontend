/**
 * Region × Day Heatmap Card
 * Shows # of journal entries by region by day as an ECharts heatmap.
 * X-axis = dates, Y-axis = regions, cell color intensity = journal count.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchRegionDayTrends, type MJEFilters, type RegionDayTrendRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, fmtDate, fmtNum, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    groupBy: 'day' | 'week' | 'month';
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const RegionDayHeatmapCard: React.FC<Props> = ({ filters, groupBy, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<RegionDayTrendRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const [localGroupBy, setLocalGroupBy] = useState<'day' | 'week' | 'month'>(groupBy);
    const [useBD, setUseBD] = useState(true); // Business Day toggle
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    /**
     * Convert a YYYY-MM-DD date to its Business Day label.
     * BD1 = first Mon-Fri of the month, BD2 = second, etc.
     * Returns "Mon BD3" (with month prefix when data spans multiple months).
     */
    const toBD = useCallback((dateStr: string, multiMonth: boolean): string => {
        const d = new Date(dateStr + 'T00:00:00');
        const year = d.getFullYear();
        const month = d.getMonth();
        // Count weekdays from day 1 of the month up to and including this date
        let bd = 0;
        const dayOfMonth = d.getDate();
        for (let day = 1; day <= dayOfMonth; day++) {
            const wd = new Date(year, month, day).getDay(); // 0=Sun, 6=Sat
            if (wd !== 0 && wd !== 6) bd++;
        }
        if (bd === 0) return dateStr; // weekend — shouldn't appear for daily groupBy
        const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return multiMonth ? `${MONTHS[month]} Day - ${bd}` : `Day - ${bd}`;
    }, []);

    /** Map of raw date → BD label (only when groupBy='day' and toggle is on) */
    const bdMap = useMemo(() => {
        if (!useBD || localGroupBy !== 'day' || !data.length) return null;
        const dates = [...new Set(data.map(r => fmtDate(r.period)))].sort();
        // Detect if data spans multiple months
        const months = new Set(dates.map(d => d.slice(0, 7)));
        const multiMonth = months.size > 1;
        const map = new Map<string, string>();
        for (const d of dates) {
            map.set(d, toBD(d, multiMonth));
        }
        return map;
    }, [data, useBD, localGroupBy, toBD]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchRegionDayTrends(filters, localGroupBy, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGroupBy, localGranularity]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.data) {
            const [dateIdx, regionIdx] = params.data;
            const dates = [...new Set(data.map(r => fmtDate(r.period)))].sort();
            const regions = [...new Set(data.map(r => r.region))].sort();
            if (dates[dateIdx] && regions[regionIdx]) {
                const startDate = dates[dateIdx];
                let endDate = startDate;
                if (localGroupBy === 'week') {
                    const d = new Date(startDate + 'T00:00:00');
                    d.setDate(d.getDate() + 6);
                    endDate = d.toISOString().slice(0, 10);
                } else if (localGroupBy === 'month') {
                    const d = new Date(startDate + 'T00:00:00');
                    d.setMonth(d.getMonth() + 1);
                    d.setDate(d.getDate() - 1);
                    endDate = d.toISOString().slice(0, 10);
                }
                onDrilldown('region', regions[regionIdx], { dateFrom: startDate, dateTo: endDate });
            }
        }
    }, [onDrilldown, data, localGroupBy]);

    const option = useMemo(() => {
        if (!data.length) return null;

        const regions = [...new Set(data.map(r => r.region))].sort();
        const dates = [...new Set(data.map(r => fmtDate(r.period)))].sort();
        const xLabels = bdMap ? dates.map(d => bdMap.get(d) || d) : dates;

        // Build lookup for fast access
        const lookup = new Map<string, number>();
        for (const r of data) {
            lookup.set(`${fmtDate(r.period)}|${r.region}`, r.journal_count);
        }

        // Build heatmap data: [xIndex, yIndex, value]
        const heatmapData: [number, number, number][] = [];
        let maxVal = 0;
        for (let xi = 0; xi < dates.length; xi++) {
            for (let yi = 0; yi < regions.length; yi++) {
                const val = lookup.get(`${dates[xi]}|${regions[yi]}`) || 0;
                heatmapData.push([xi, yi, val]);
                if (val > maxVal) maxVal = val;
            }
        }

        return {
            tooltip: {
                position: 'top' as const,
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 13 },
                formatter: (params: any) => {
                    const [xi, yi, val] = params.data;
                    const dateLabel = bdMap ? `${bdMap.get(dates[xi]) || dates[xi]} (${dates[xi]})` : dates[xi];
                    return `<strong>${regions[yi]}</strong><br/>${dateLabel}<br/>Journals: <strong>${fmtNum(val)}</strong>`;
                },
            },
            grid: { left: 120, right: 60, top: 20, bottom: 160 },
            xAxis: {
                type: 'category' as const,
                data: xLabels,
                splitArea: { show: true },
                axisLabel: { rotate: 45, fontSize: 11, color: '#475569', fontWeight: 600 as const, margin: 12 },
                axisLine: { lineStyle: { color: '#cbd5e1' } },
            },
            yAxis: {
                type: 'category' as const,
                data: regions,
                splitArea: { show: true },
                axisLabel: { fontSize: 12, color: '#475569', fontWeight: 600 as const },
            },
            visualMap: {
                min: 0,
                max: maxVal || 1,
                calculable: true,
                orient: 'horizontal' as const,
                left: 'center',
                bottom: 8,
                inRange: {
                    color: ['#f0f9ff', '#bae6fd', '#38bdf8', '#0284c7', '#075985', '#0c4a6e'],
                },
                textStyle: { color: '#64748b', fontSize: 11 },
            },
            dataZoom: [
                { type: 'inside' as const, xAxisIndex: 0, start: 0, end: 100 },
                { type: 'slider' as const, xAxisIndex: 0, height: 18, bottom: 90, borderColor: '#e2e8f0', fillerColor: 'rgba(37,99,235,0.08)', handleStyle: { color: '#2563eb' } },
            ],
            animationDuration: 600,
            animationEasing: 'cubicInOut' as const,
            series: [{
                type: 'heatmap' as const,
                data: heatmapData,
                label: {
                    show: dates.length <= 31 && regions.length <= 8,
                    fontSize: 10,
                    color: '#1e293b',
                    formatter: (params: any) => params.data[2] > 0 ? fmtNum(params.data[2]) : '',
                },
                emphasis: {
                    itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.15)' },
                },
                itemStyle: { borderWidth: 2, borderColor: '#ffffff', borderRadius: 3 },
            }],
        };
    }, [data, bdMap]);

    const handleExportCSV = () => {
        const exportData = data.map(r => {
            const date = fmtDate(r.period);
            return {
                ...r,
                period: date,
                business_day: bdMap ? bdMap.get(date) || '' : '',
            };
        });
        const cols = [
            { key: 'period', header: 'Date' },
            ...(bdMap ? [{ key: 'business_day', header: 'Business Day' }] : []),
            { key: 'region', header: 'Region' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
        ];
        exportToCSV(exportData, 'je_by_region_by_day', cols);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'je_by_region_by_day', {
                title: 'Journal Entry by Region by Posted Day',
                orientation: 'landscape',
            });
        }
    };

    const groupByLabel = localGroupBy === 'day' ? 'Posted Day' : localGroupBy === 'week' ? 'Posted Week' : 'Posted Month';

    return (
        <Section
            title={`Journal Entry by Region by ${groupByLabel}`}
            subtitle="Shows which day each region is posting journal entries for the given period"
            full
            headerRight={
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {/* Business Day toggle (only visible in Day mode) */}
                    {localGroupBy === 'day' && (
                        <button
                            onClick={() => setUseBD(prev => !prev)}
                            style={{
                                padding: '4px 12px', borderRadius: 16, border: '1px solid #d1d5db',
                                background: useBD ? '#1e3a5f' : '#f8fafc',
                                color: useBD ? '#fff' : '#64748b',
                                fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
                            }}
                            title={useBD ? 'Switch to calendar dates' : 'Switch to Business Day labels'}
                        >
                            {useBD ? 'BD' : 'Date'}
                        </button>
                    )}
                    {/* Day / Week / Month toggle */}
                    <div style={{ display: 'flex', gap: 4 }}>
                        {(['day', 'week', 'month'] as const).map(g => (
                            <button
                                key={g}
                                onClick={() => setLocalGroupBy(g)}
                                style={{
                                    padding: '4px 12px', borderRadius: 16, border: '1px solid #d1d5db',
                                    background: localGroupBy === g ? '#1e3a5f' : '#f8fafc',
                                    color: localGroupBy === g ? '#fff' : '#64748b',
                                    fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
                                }}
                            >
                                {g.charAt(0).toUpperCase() + g.slice(1)}
                            </button>
                        ))}
                    </div>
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
                        style={{ height: 480, cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default RegionDayHeatmapCard;
