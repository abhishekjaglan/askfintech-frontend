/**
 * MJE Reclass bucket distribution — donut chart with drilldown.
 */
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import {
    fetchMJEReclassBucketClassification,
    type MJEFilters,
    type MJEReclassBucketClassificationRow,
    type MJEReclassBucketClassificationValidation,
} from '../../services/mjeAnalyticsApi';
import { Section, Spinner, NoData, PALETTE_VIVID, fmtNum } from './shared';
import CardExportMenu from './CardExportMenu';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';

interface Props {
    filters: MJEFilters;
    onDrilldown?: (field: string, value: string, additionalFilters?: Record<string, string>) => void;
}

const MJEReclassBucketDonutCard: React.FC<Props> = ({ filters, onDrilldown }) => {
    const [buckets, setBuckets] = useState<MJEReclassBucketClassificationRow[]>([]);
    const [validation, setValidation] = useState<MJEReclassBucketClassificationValidation | null>(null);
    const [loading, setLoading] = useState(true);
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetchMJEReclassBucketClassification(filters)
            .then((data) => {
                if (!cancelled) {
                    setBuckets(data.buckets);
                    setValidation(data.validation);
                }
            })
            .catch(console.warn)
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [filters]);

    const chartData = useMemo(
        () => buckets.filter((row) => row.header_count > 0),
        [buckets]
    );

    const totalHeaders = useMemo(
        () => buckets.reduce((sum, row) => sum + row.header_count, 0),
        [buckets]
    );

    const subtitle = useMemo(() => {
        if (!validation) return undefined;
        if (validation.delta === 0) {
            return `Coverage check passed (${fmtNum(validation.total_headers)} headers)`;
        }
        return `Coverage mismatch (delta ${fmtNum(validation.delta)})`;
    }, [validation]);

    const handleChartClick = useCallback((params: { name?: string }) => {
        if (onDrilldown && params.name) {
            onDrilldown('mjeReclassBucket', params.name);
        }
    }, [onDrilldown]);

    const handleBucketClick = useCallback((bucket: string) => {
        if (onDrilldown) {
            onDrilldown('mjeReclassBucket', bucket);
        }
    }, [onDrilldown]);

    const option = useMemo(() => {
        if (!chartData.length) return null;
        return {
            tooltip: {
                trigger: 'item' as const,
                formatter: '{b}: {c} headers ({d}%)',
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#e5e7eb',
                textStyle: { color: '#1e293b', fontSize: 13 },
            },
            legend: { show: false },
            series: [{
                type: 'pie' as const,
                radius: ['42%', '68%'],
                center: ['50%', '48%'],
                avoidLabelOverlap: true,
                itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 3 },
                label: {
                    show: true,
                    fontSize: 11,
                    color: '#475569',
                    formatter: '{b}\n{c}',
                    overflow: 'break',
                    width: 110,
                },
                labelLine: { length: 12, length2: 8, smooth: true },
                emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' as const }, scaleSize: 8 },
                data: chartData.map((row, i) => ({
                    name: row.bucket,
                    value: row.header_count,
                    itemStyle: { color: PALETTE_VIVID[i % PALETTE_VIVID.length] },
                })),
            }],
        };
    }, [chartData]);

    const handleExportCSV = () => {
        exportToCSV(buckets, 'mje_reclass_bucket_classification', [
            { key: 'seq', header: 'Sequence' },
            { key: 'bucket', header: 'Bucket' },
            { key: 'header_count', header: 'Header Count' },
        ]);
    };

    const handleExportPDF = async () => {
        if (chartRef.current) {
            await exportToPDF(chartRef.current, 'mje_reclass_bucket_classification', {
                title: 'MJE Reclass Bucket Classification',
                orientation: 'portrait',
            });
        }
    };

    return (
        <Section
            title="MJE Reclass Bucket Classification"
            subtitle={subtitle}
            headerRight={
                <CardExportMenu
                    onExportCSV={handleExportCSV}
                    onExportPDF={handleExportPDF}
                    disabled={loading || buckets.length === 0}
                />
            }
        >
            <div ref={chartRef}>
                {loading ? (
                    <Spinner />
                ) : option ? (
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(420px, 1.35fr) minmax(300px, 0.85fr)',
                        gap: 16,
                        alignItems: 'stretch',
                    }}>
                        <ReactECharts
                            option={option}
                            style={{ height: 380, cursor: onDrilldown ? 'pointer' : 'default' }}
                            onEvents={{ click: handleChartClick }}
                        />

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 380, overflowY: 'auto', paddingRight: 4 }}>
                            {buckets.map((row, idx) => (
                                <button
                                    key={row.bucket}
                                    type="button"
                                    onClick={() => handleBucketClick(row.bucket)}
                                    disabled={!onDrilldown}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        padding: '9px 10px',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: 8,
                                        background: '#fff',
                                        cursor: onDrilldown ? 'pointer' : 'default',
                                        opacity: onDrilldown ? 1 : 0.8,
                                        textAlign: 'left' as const,
                                    }}
                                    title={onDrilldown ? `Drill down: ${row.bucket}` : undefined}
                                >
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#334155', fontSize: 12 }}>
                                        <span
                                            style={{
                                                width: 10,
                                                height: 10,
                                                borderRadius: '50%',
                                                background: PALETTE_VIVID[idx % PALETTE_VIVID.length],
                                                display: 'inline-block',
                                            }}
                                        />
                                        {row.bucket}
                                    </span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                        <span style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                                            {fmtNum(row.header_count)}
                                        </span>
                                        <span style={{
                                            fontSize: 10,
                                            fontWeight: 600,
                                            color: '#64748b',
                                            background: '#f1f5f9',
                                            borderRadius: 4,
                                            padding: '1px 5px',
                                            minWidth: 42,
                                            textAlign: 'right' as const,
                                        }}>
                                            {totalHeaders > 0 ? ((row.header_count / totalHeaders) * 100).toFixed(1) + '%' : '—'}
                                        </span>
                                    </span>
                                </button>
                            ))}

                            <div style={{
                                marginTop: 2,
                                width: '100%',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '10px 10px',
                                border: '1px solid #cbd5e1',
                                borderRadius: 8,
                                background: '#f8fafc',
                            }}>
                                <span style={{ color: '#0f172a', fontSize: 12, fontWeight: 700 }}>Total</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                    <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                                        {fmtNum(totalHeaders)}
                                    </span>
                                    <span style={{
                                        fontSize: 10,
                                        fontWeight: 700,
                                        color: '#475569',
                                        background: '#e2e8f0',
                                        borderRadius: 4,
                                        padding: '1px 5px',
                                        minWidth: 42,
                                        textAlign: 'right' as const,
                                    }}>
                                        {totalHeaders > 0 ? '100.0%' : '0.0%'}
                                    </span>
                                </span>
                            </div>
                        </div>
                    </div>
                ) : (
                    <NoData />
                )}
            </div>
        </Section>
    );
};

export default MJEReclassBucketDonutCard;
