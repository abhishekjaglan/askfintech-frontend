/**
 * Dollar Threshold × Region — grouped bar chart with updated buckets.
 * Includes a toggle to switch between threshold columns: net, debit, credit, smart.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchDollarThresholdByRegion, type MJEFilters, type DollarThresholdRow, type Granularity, type ThresholdColumn } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, GranularityToggle, FilterToggle, FilterSeparator, type ToggleOption } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    /** Initial threshold column (user can toggle) */
    initialThresholdColumn?: ThresholdColumn;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const BUCKET_ORDER = [
    'Under $100', '$100 - $500', '$500 - $1,000', '$1,000 - $5,000',
    '$5,000 - $10,000', '$10,000 - $50,000', '$50,000 - $100,000', '$100,000 - $500,000',
    '$500,000 - $1,000,000', '$1,000,000 - $2,000,000', '$2,000,000 - $5,000,000',
    '$5,000,000 - $10,000,000', '$10,000,000 - $15,000,000', 'Over $15,000,000',
];

/** Threshold column options for the toggle */
const THRESHOLD_OPTIONS: ToggleOption<ThresholdColumn>[] = [
    { value: 'net', label: 'Net', activeColor: 'bg-indigo-600 text-white' },
    { value: 'debit', label: 'Debit', activeColor: 'bg-indigo-600 text-white' },
    { value: 'credit', label: 'Credit', activeColor: 'bg-indigo-600 text-white' },
    { value: 'smart', label: 'Smart', activeColor: 'bg-amber-500 text-white' },
];

/** Default subtitles based on threshold column */
const DEFAULT_SUBTITLES: Record<ThresholdColumn, string> = {
    net: 'Distribution based on net USD amounts (debit - credit)',
    debit: 'Distribution based on debit USD amounts only',
    credit: 'Distribution based on credit USD amounts only',
    smart: 'Uses debit if non-zero, then credit, then net',
};

const DollarThresholdCard: React.FC<Props> = ({
    filters,
    granularity: defaultGranularity,
    initialThresholdColumn = 'smart',
    onDrilldown,
}) => {
    const [data, setData] = useState<DollarThresholdRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);
    const [thresholdColumn, setThresholdColumn] = useState<ThresholdColumn>(initialThresholdColumn);
    const chartRef = useRef<HTMLDivElement>(null);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchDollarThresholdByRegion(filters, localGranularity, thresholdColumn)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity, thresholdColumn]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.name) {
            // params.name is region, params.seriesName is dollar bucket
            // Include dollarBucketColumn so drilldown uses the same column logic
            if (params.seriesName) {
                onDrilldown('region', params.name, {
                    dollarBucket: params.seriesName,
                    dollarBucketColumn: thresholdColumn,
                });
            } else {
                onDrilldown('region', params.name);
            }
        }
    }, [onDrilldown, thresholdColumn]);

    const option = useMemo(() => {
        if (!data.length) return null;
        const regions = [...new Set(data.map(r => r.region))];
        const buckets = BUCKET_ORDER.filter(b => data.some(r => r.dollar_bucket === b));
        return {
            tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' as const }, backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 } },
            legend: { data: buckets, bottom: 0, type: 'scroll' as const, textStyle: { fontSize: 11, color: '#475569', fontWeight: 500 } },
            grid: { left: 70, right: 30, top: 20, bottom: 85 },
            xAxis: { type: 'category' as const, data: regions, axisLabel: { rotate: 15, fontSize: 13, color: '#334155', fontWeight: 600 as const, margin: 20 }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
            yAxis: { type: 'value' as const, name: 'Journals', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            series: buckets.map((bucket, i) => ({
                name: bucket, type: 'bar' as const,
                data: regions.map(reg => {
                    const row = data.find(r => r.region === reg && r.dollar_bucket === bucket);
                    return row ? row.journal_count : 0;
                }),
                itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length], borderRadius: [3, 3, 0, 0] },
            })),
        };
    }, [data]);

    const filePrefix = `dollar_threshold_${thresholdColumn}_by_region`;

    const handleExportCSV = () => {
        exportToCSV(data, filePrefix, [
            { key: 'region', header: 'Region' },
            { key: 'dollar_bucket', header: 'Dollar Bucket' },
            { key: 'journal_count', header: 'Journal Count' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, filePrefix, {
                title: 'Dollar Threshold Buckets by Region',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section
            title="Dollar Threshold Buckets by Region"
            subtitle={DEFAULT_SUBTITLES[thresholdColumn]}
            full
            headerRight={
                <div className="flex items-center gap-3">
                    <FilterToggle<ThresholdColumn>
                        value={thresholdColumn}
                        onChange={setThresholdColumn}
                        options={THRESHOLD_OPTIONS.map(opt => ({
                            ...opt,
                            title: DEFAULT_SUBTITLES[opt.value],
                        }))}
                    />
                    <FilterSeparator />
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
