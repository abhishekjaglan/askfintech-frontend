/**
 * Aging Region Summary Card
 * Shows count of reconciling items by region and aging buckets.
 * All regions derived dynamically from data.
 * Includes % items aged 60+ days per region.
 * Split aging buckets: 0-30, 31-60, 61-90, 91-180, 180+ (audit requirement).
 */

import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber, formatPeriod } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchAgingRegionSummary, fetchFilterOptions } from '../../services/atrAnalyticsApi';
import type { ATRFilters, AgingRegionSummaryRow } from '../../services/atrAnalyticsApi';
import ExportPanel from './ExportPanel';
import type { ExportItem } from './ExportPanel';
import { exportToPDF, exportToPNG } from '../../utils/exportUtils';

const REGION_ORDER = ['NAMER', 'EUROPE', 'APAC', 'MEA', 'CLA', 'GLOBAL', 'CATM'];

function sortRegions(regions: string[]): string[] {
  return [...regions].sort((a, b) => {
    const ai = REGION_ORDER.indexOf(a);
    const bi = REGION_ORDER.indexOf(b);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });
}

function buildRegionRows(regions: string[]): string[][] {
  if (regions.length <= 4) return [regions];
  return [regions.slice(0, 4), regions.slice(4)];
}

function getRowGridClass(columns: number): string {
  if (columns <= 1) return 'grid-cols-1';
  if (columns === 2) return 'grid-cols-2 lg:grid-cols-2';
  if (columns === 3) return 'grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-2 lg:grid-cols-4';
}

interface Props {
  filters: ATRFilters;
  comparePeriod?: number;
}

const AgingRegionSummaryCard: React.FC<Props> = ({ filters, comparePeriod: externalComparePeriod }) => {
  const [data, setData] = useState<AgingRegionSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [availablePeriods, setAvailablePeriods] = useState<number[]>([]);
  const [selectedComp, setSelectedComp] = useState<number | undefined>(externalComparePeriod);

  // Effective comparison period: external prop > internal selection > undefined (previous period)
  const effectiveComp = externalComparePeriod ?? selectedComp;

  // Load available periods on mount
  useEffect(() => {
    fetchFilterOptions()
      .then((opts) => setAvailablePeriods(opts.periods.sort((a, b) => b - a)))
      .catch(() => {/* ignore */});
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchAgingRegionSummary(filters, effectiveComp);
        if (!cancelled) setData(result);
      } catch (err: unknown) {
        if (!cancelled) setError((err as Error)?.message || 'Failed to load data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadData();
    return () => { cancelled = true; };
  }, [filters, effectiveComp]);

  const { regions, pctAged60Plus, items60Plus, momPctChange, buildRegionChart, currentPeriod } = useMemo(() => {
    if (!data.length)
      return {
        regions: [],
        pctAged60Plus: {} as Record<string, number | null>,
        items60Plus: {} as Record<string, number | null>,
        momPctChange: {} as Record<string, number | null>,
        buildRegionChart: () => ({}),
        currentPeriod: 0,
      };

    const allRegions = sortRegions([...new Set(data.map((d) => d.region))]);
    const allPeriods = [...new Set(data.map((d) => d.period_year_month))].sort((a, b) => a - b);
    const [compPeriod, curPeriod] =
      allPeriods.length >= 2 ? [allPeriods[0], allPeriods[1]] : [allPeriods[0], allPeriods[0]];

    // % aged 60+ and count for the current period
    const curData = data.filter((d) => d.period_year_month === curPeriod);
    const regionPcts: Record<string, number | null> = {};
    const region60Plus: Record<string, number | null> = {};
    const momMap: Record<string, number | null> = {};
    allRegions.forEach((region) => {
      const row = curData.find((d) => d.region === region);
      regionPcts[region] = row?.pct_aged_60_plus ?? null;
      // Sum items in buckets 61-90, 91-180, 180+ for current period
      const aged60Rows = data.filter(
        (d) => d.region === region && d.period_year_month === curPeriod &&
          ['61-90', '91-180', '180+'].includes(d.aging_bucket)
      );
      const total60 = aged60Rows.reduce((sum, r) => sum + (r.item_count || 0), 0);
      region60Plus[region] = total60;

      // MoM change: use backend-computed mom_change (pct_aged_60_plus of current - previous)
      // Positive = worsening (more 60+ items as % of total). Negative = improvement.
      const rowWithMom = curData.find((d) => d.region === region && d.mom_change !== undefined && d.mom_change !== null);
      momMap[region] = rowWithMom?.mom_change ?? null;
    });

    const buildChart = (regionName: string) => {
      const regionData = data.filter((d) => d.region === regionName);
      const agingBuckets = ['0-30', '31-60', '61-90', '91-180', '180+'];
      const bucketLabels = ['0-30', '31-60', '61-90', '91+'];

      const getValues = (period: number) => {
        const vals = agingBuckets.map((bucket) => {
          const row = regionData.find((d) => d.aging_bucket === bucket && d.period_year_month === period);
          return row?.item_count || 0;
        });
        return [vals[0], vals[1], vals[2], vals[3] + vals[4]];
      };

      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: (params: EChartsTooltipParam[]) => {
            const bucket = params[0]?.axisValueLabel || '';
            let content = `<strong>${bucket}</strong><br/>`;
            params.forEach((p: EChartsTooltipParam) => {
              content += `${p.marker} ${p.seriesName}: ${formatNumber(p.value as number)}<br/>`;
            });
            return content;
          },
        },
        legend: {
          data: [formatPeriod(compPeriod), formatPeriod(curPeriod)],
          bottom: 0,
          textStyle: { fontSize: 12 },
          itemWidth: 14,
          itemHeight: 14,
        },
        grid: { left: 50, right: 8, top: 25, bottom: 50 },
        xAxis: { type: 'category', data: bucketLabels, axisLabel: { fontSize: 12 } },
        yAxis: {
          type: 'value',
          name: 'Count of Recon Items',
          nameLocation: 'middle',
          nameRotate: 90,
          nameGap: 38,
          nameTextStyle: { fontSize: 11, color: '#666' },
          axisLabel: { formatter: (v: number) => formatNumber(v), fontSize: 11 },
        },
        series: [
          {
            name: formatPeriod(compPeriod),
            type: 'bar',
            data: getValues(compPeriod),
            itemStyle: { color: '#C0C0C0' },
            barWidth: '25%',
            barGap: '30%',
            barCategoryGap: '40%',
            label: { show: true, position: 'top', fontSize: 14, fontWeight: 'bold', color: '#555' },
          },
          {
            name: formatPeriod(curPeriod),
            type: 'bar',
            data: getValues(curPeriod),
            itemStyle: { color: ATR_COLORS.primary },
            barWidth: '25%',
            barGap: '30%',
            barCategoryGap: '40%',
            label: { show: true, position: 'top', fontSize: 14, fontWeight: 'bold', color: '#222' },
          },
        ],
      };
    };

    return {
      regions: allRegions,
      pctAged60Plus: regionPcts,
      items60Plus: region60Plus,
      momPctChange: momMap,
      buildRegionChart: buildChart,
      currentPeriod: curPeriod,
    };
  }, [data]);

  const regionRows = useMemo(() => buildRegionRows(regions), [regions]);

  const handleExportFullPNG = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPNG(contentRef.current, 'aging_items_summary_full_visual');
  }, []);

  const handleExportFullPDF = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPDF(contentRef.current, 'aging_items_summary_full_visual', {
      title: 'Aging Items Summary',
      orientation: 'landscape',
    });
  }, []);

  const handleExportRowPNG = useCallback(async (rowIndex: number) => {
    const row = rowRefs.current[rowIndex];
    if (!row) return;
    const names = regionRows.length === 2
      ? ['top_row', 'bottom_row']
      : ['top_row', 'middle_row', 'bottom_row'];
    const name = names[rowIndex] ?? `row_${rowIndex + 1}`;
    await exportToPNG(row, `aging_items_summary_${name}`);
  }, [regionRows.length]);

  const handleExportRowPDF = useCallback(async (rowIndex: number) => {
    const row = rowRefs.current[rowIndex];
    if (!row) return;
    const labels = regionRows.length === 2
      ? ['Top Row', 'Bottom Row']
      : ['Top Row', 'Middle Row', 'Bottom Row'];
    const label = labels[rowIndex] ?? `Row ${rowIndex + 1}`;
    await exportToPDF(row, `aging_items_summary_${label.toLowerCase().replace(' ', '_')}`, {
      title: `Aging Items Summary - ${label}`,
      orientation: 'landscape',
    });
  }, [regionRows.length]);

  const exportItems: ExportItem[] = useMemo(() => {
    const items: ExportItem[] = [
      { id: 'full', label: 'Full Visual', exportPNG: handleExportFullPNG, exportPDF: handleExportFullPDF },
    ];
    const rowLabels = regionRows.length === 2
      ? ['Top Row', 'Bottom Row']
      : ['Top Row', 'Middle Row', 'Bottom Row'];
    regionRows.forEach((_, rowIndex) => {
      const label = rowLabels[rowIndex] ?? `Row ${rowIndex + 1}`;
      items.push({
        id: `row-${rowIndex}`,
        label,
        exportPNG: () => handleExportRowPNG(rowIndex),
        exportPDF: () => handleExportRowPDF(rowIndex),
      });
    });
    return items;
  }, [handleExportFullPNG, handleExportFullPDF, handleExportRowPNG, handleExportRowPDF, regionRows]);

  // Period selector options: exclude current period from dropdown
  const periodOptions = useMemo(() => {
    return availablePeriods.filter((p) => p !== currentPeriod);
  }, [availablePeriods, currentPeriod]);

  return (
    <CardWrapper
      title="Aging Items Summary"
      loading={loading}
      error={error}
      headerRight={
        <div className="flex items-center gap-3">
          {!externalComparePeriod && periodOptions.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500">Compare to:</label>
              <select
                className="text-xs border border-gray-300 rounded px-2 py-1 bg-white"
                value={selectedComp ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedComp(val ? Number(val) : undefined);
                }}
              >
                <option value="">Previous Period</option>
                {periodOptions.map((p) => (
                  <option key={p} value={p}>{formatPeriod(p)}</option>
                ))}
              </select>
            </div>
          )}
          <span className="text-xs text-gray-400">Count of Reconciling Items by Region and Aging</span>
          <ExportPanel disabled={loading || !regions.length} items={exportItems} />
        </div>
      }
    >
      <div className="space-y-5" ref={contentRef}>
        {/* Region Charts Grid - each region has its own 60+ metrics + chart */}
        {regionRows.map((rowRegions, rowIndex) => (
          <div
            key={`aging-row-${rowIndex + 1}`}
            ref={(el) => {
              rowRefs.current[rowIndex] = el;
            }}
            className={`grid ${getRowGridClass(rowRegions.length)} gap-4`}
          >
            {rowRegions.map((region) => {
             const pct = pctAged60Plus[region];
             const count60 = items60Plus[region];
             const pctNum = pct !== null && pct !== undefined ? Number(pct) : null;
             const momPct = momPctChange[region];
             const momIsPositive = momPct !== null && momPct > 0;
             const momIsNegative = momPct !== null && momPct < 0;

             return (
              <div key={region} className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm">
                {/* 60+ metric boxes + MoM at top of each region */}
                <div className="flex gap-2 mb-2">
                  <div className="flex-1 bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-1.5 px-2 text-center">
                    <div className="text-[10px] text-teal-700 uppercase leading-tight font-semibold">Items 60+ Days</div>
                    <div className="text-xl font-bold text-gray-900">
                      {count60 !== null ? formatNumber(count60) : '--'}
                    </div>
                  </div>
                  <div className="flex-1 bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-1.5 px-2 text-center">
                    <div className="text-[10px] text-teal-700 uppercase leading-tight font-semibold">% of Total</div>
                    <div className="text-xl font-bold text-gray-900">
                      {pctNum !== null && !isNaN(pctNum) ? `${pctNum.toFixed(1)}%` : '--'}
                    </div>
                  </div>
                  <div className={`flex-1 text-center border rounded-md py-1.5 px-2 ${
                    momIsPositive ? 'bg-gradient-to-r from-red-50 to-white border-red-200' :
                    momIsNegative ? 'bg-gradient-to-r from-green-50 to-white border-green-200' :
                    'bg-gradient-to-r from-gray-50 to-white border-gray-200'
                  }`}>
                    <div className="text-[10px] text-gray-500 uppercase leading-tight font-semibold">MoM Change</div>
                    <div className="flex items-center justify-center gap-0.5">
                      <span className={`text-base ${
                        momIsPositive ? 'text-red-500' :
                        momIsNegative ? 'text-green-500' :
                        'text-gray-400'
                      }`}>
                        {momIsPositive ? '▲' : momIsNegative ? '▼' : '—'}
                      </span>
                      <span className={`text-base font-bold ${
                        momIsPositive ? 'text-red-600' :
                        momIsNegative ? 'text-green-600' :
                        'text-gray-600'
                      }`}>
                        {momPct !== null ? `${momPct > 0 ? '+' : ''}${momPct.toFixed(1)}%` : '--'}
                      </span>
                    </div>
                  </div>
                </div>
                {/* Region name */}
                <h5 className="text-center text-base font-semibold text-gray-700 mb-1">{region}</h5>
                {/* Chart */}
                {data.filter((d) => d.region === region).length > 0 ? (
                  <ReactECharts option={buildRegionChart(region)} style={{ height: 300 }} notMerge />
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-gray-400 text-sm">
                    No data
                  </div>
                )}
              </div>
             );
            })}
          </div>
        ))}

        <div className="text-xs text-gray-400 text-center italic">
          Note: For audit needs, 91+ aging can be further split into 91-180 and 180+ in detailed reports.
        </div>
      </div>
    </CardWrapper>
  );
};

export default AgingRegionSummaryCard;
