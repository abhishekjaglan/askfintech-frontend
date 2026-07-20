/**
 * Category Type Breakdown — horizontal bar chart.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { fetchHFMProducts, type MJEFilters, type HFMProductRow, type Granularity } from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_GRADIENT, GranularityToggle } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    granularity: Granularity;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const HFMProductCard: React.FC<Props> = ({ filters, granularity: defaultGranularity, onDrilldown }) => {
    const [data, setData] = useState<HFMProductRow[]>([]);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);
    const sortedDataRef = useRef<HFMProductRow[]>([]);
    const [localGranularity, setLocalGranularity] = useState<Granularity>(defaultGranularity);

    // Sync with parent granularity
    useEffect(() => setLocalGranularity(defaultGranularity), [defaultGranularity]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchHFMProducts(filters, localGranularity)
            .then(d => { if (!cancelled) setData(d); })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters, localGranularity]);

    // Apply 80/20 rule: show individual items contributing to top 80%, club the rest as "Others"
    const processedData = useMemo(() => {
        if (!data.length) return [];
        const descending = [...data].sort((a, b) => b.journal_count - a.journal_count);
        const total = descending.reduce((s, r) => s + r.journal_count, 0);
        const threshold = total * 0.8;

        let cumulative = 0;
        const topItems: HFMProductRow[] = [];
        let othersCount = 0;
        let othersUsd = 0;
        let othersUsers = 0;
        let othersRegions = 0;
        let othersItemCount = 0;

        for (const row of descending) {
            if (cumulative < threshold) {
                topItems.push(row);
                cumulative += row.journal_count;
            } else {
                othersCount += row.journal_count;
                othersUsd += row.usd_volume;
                othersUsers += row.unique_users;
                othersRegions += row.unique_regions;
                othersItemCount++;
            }
        }

        if (othersItemCount > 0) {
            topItems.push({
                hfm_product: `Others (${othersItemCount} products)`,
                journal_count: othersCount,
                usd_volume: othersUsd,
                unique_users: othersUsers,
                unique_regions: othersRegions,
            });
        }
        return topItems;
    }, [data]);

    const handleChartClick = useCallback((params: any) => {
        if (onDrilldown && params.dataIndex !== undefined) {
            const item = sortedDataRef.current[params.dataIndex];
            // Don't drill down on "Others" aggregated row
            if (item && !item.hfm_product.startsWith('Others')) {
                onDrilldown('hfmProduct', item.hfm_product);
            }
        }
    }, [onDrilldown]);

    const option = useMemo(() => {
        if (!processedData.length) return null;
        // Reverse for horizontal bar (bottom-to-top)
        const sorted = [...processedData].reverse();
        sortedDataRef.current = sorted;
        return {
            tooltip: {
                trigger: 'axis' as const, axisPointer: { type: 'shadow' as const },
                backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#e5e7eb', textStyle: { color: '#1e293b', fontSize: 13 },
                formatter: (params: any) => {
                    const p = Array.isArray(params) ? params[0] : params;
                    const item = sorted[p.dataIndex];
                    const isOthers = item.hfm_product.startsWith('Others');
                    return `<b>${item.hfm_product}</b><br/>Journals: <b>${item.journal_count.toLocaleString()}</b>`
                        + (isOthers ? '<br/><i style="color:#94a3b8">Aggregated tail (bottom 20%)</i>' : '');
                },
            },
            grid: { left: 200, right: 80, top: 10, bottom: 20 },
            xAxis: { type: 'value' as const, name: 'Journals', nameTextStyle: { color: '#64748b', fontSize: 12, fontWeight: 600 }, axisLabel: { color: '#475569', fontSize: 12 }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
            yAxis: {
                type: 'category' as const,
                data: sorted.map(r => r.hfm_product?.length > 28 ? r.hfm_product.slice(0, 28) + '…' : r.hfm_product),
                axisLabel: { fontSize: 12, color: '#334155', fontWeight: 500 as const },
            },
            series: [{
                type: 'bar' as const,
                data: sorted.map((r, i) => {
                    const isOthers = r.hfm_product.startsWith('Others');
                    return {
                        value: r.journal_count,
                        itemStyle: isOthers
                            ? { color: '#cbd5e1', borderRadius: [0, 6, 6, 0], borderWidth: 1, borderColor: '#94a3b8', borderType: 'dashed' as const }
                            : {
                                color: { type: 'linear' as const, x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][0] }, { offset: 1, color: PALETTE_GRADIENT[i % PALETTE_GRADIENT.length][1] }] },
                                borderRadius: [0, 6, 6, 0],
                            },
                    };
                }),
                barMaxWidth: 22,
                label: { show: true, position: 'right' as const, formatter: '{c}', fontSize: 11, color: '#475569' },
            }],
        };
    }, [processedData]);

    const handleExportCSV = () => {
        exportToCSV(data, 'hfm_product_breakdown', [
            { key: 'hfm_product', header: 'Category Type' },
            { key: 'journal_count', header: 'Journal Count' },
            { key: 'usd_volume', header: 'USD Volume' },
            { key: 'unique_users', header: 'Unique Users' },
            { key: 'unique_regions', header: 'Unique Regions' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'hfm_product_breakdown', {
                title: 'Journal Entry Classification based on Category Type',
                orientation: 'landscape',
            });
        }
    };

    return (
        <Section 
            title="Journal Entry Classification based on Category Type" 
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
                        style={{ height: Math.max(300, processedData.length * 32), cursor: onDrilldown ? 'pointer' : 'default' }}
                        onEvents={{ click: handleChartClick }}
                    />
                ) : <NoData />}
            </div>
        </Section>
    );
};

export default HFMProductCard;
