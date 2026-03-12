/**
 * Dollar Threshold × Region — grouped bar chart with updated buckets.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchDollarThresholdByRegion, type MJEFilters, type DollarThresholdRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const BUCKET_ORDER = [
    'Under $100', '$100 - $500', '$500 - $1,000', '$1,000 - $5,000',
    '$5,000 - $10,000', '$10,000 - $100,000', '$100,000 - $1,000,000', 'Over $1,000,000',
];

const DollarThresholdCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<DollarThresholdRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const chartRef = useRef<HTMLDivElement>(null);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchDollarThresholdByRegion(filters, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.name) {
            // params.name is region, params.seriesName is dollar bucket
            if (params.seriesName) {
                onDrilldown('region', params.name, { dollarBucket: params.seriesName });
            } else {
                onDrilldown('region', params.name);
            }
        }
    }, [onDrilldown]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const regions = [...new Set(data.map(r => r.region))];
        const buckets = BUCKET_ORDER.filter(b => data.some(r => r.dollar_bucket === b));
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: buckets, bottom: 0, type: 'scroll' as const, textStyle: { fontSize: 11, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 85 },
            xAxis: { type: 'category' as const, data: regions, axisLabel: { rotate: 15, fontSize: 13, color: '#334155', fontWeight: 600 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journal Entries', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: buckets.map((bucket, i) => ({
                name: bucket, type: 'bar' as const,
                data: regions.map(reg => {
                    const row = data.find(r => r.region === reg && r.dollar_bucket === bucket);
                    return row ? row.entry_count : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length], borderRadius: [3, 3, 0, 0] },
            })),
        };
    }, [data]);

    const handleExportCSV = () => {
        exportToCSV(data, 'dollar_threshold_by_region', [
            { key: 'region', header: 'Region' },
            { key: 'dollar_bucket', header: 'Dollar Bucket' },
            { key: 'entry_count', header: 'Entry Count' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'dollar_threshold_by_region', {
                title: 'Dollar Threshold Buckets by Region',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section
            title="Dollar Threshold Buckets by Region"
            subtitle="Distribution of journal entry USD amounts across threshold tiers, broken down by region"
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
                        style={{ height: 420, cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default DollarThresholdCard;
