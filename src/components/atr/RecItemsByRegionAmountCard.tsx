/**
 * Reconciling Items by Region and Amount Card
 * Grouped bar chart showing items count by region, amount grouping, and month
 * Dynamically resolves current vs comparison period.
 * All regions from data are shown with thin bars.
 */

import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber, formatPeriod } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchItemsByRegionAmount, fetchFilterOptions } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ItemsByRegionAmountRow } from '../../services/atrAnalyticsApi';
import ExportPanel from './ExportPanel';
import type { ExportItem } from './ExportPanel';
import { exportToPDF, exportToPNG } from '../../utils/exportUtils';

interface Props {
  filters: ATRFilters;
  comparePeriod?: number;
}

const REGION_ORDER = ['NAMER', 'EUROPE', 'APAC', 'MEA', 'CLA', 'GLOBAL', 'CATM'];
const THRESHOLD_ORDER = ['$<10K', '$10K-100K', '$>100K'];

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

const RecItemsByRegionAmountCard: React.FC<Props> = ({ filters, comparePeriod: externalComparePeriod }) => {
  const [data, setData] = useState<ItemsByRegionAmountRow[]>([]);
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
        const result = await fetchItemsByRegionAmount(filters, effectiveComp);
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

  const { regions, regionTotals, compTotals, buildRegionChart, currentPeriod } = useMemo(() => {
    if (!data.length)
      return {
        regions: [],
        regionTotals: {} as Record<string, number>,
        compTotals: {} as Record<string, number>,
        buildRegionChart: (_r: string) => ({}),
        currentPeriod: 0,
      };

    // Derive unique regions and periods from data
    const allRegions = sortRegions([...new Set(data.map((d) => d.region))]);
    const allPeriods = [...new Set(data.map((d) => d.period_year_month))].sort((a, b) => a - b);
    const [compPeriod, curPeriod] = allPeriods.length >= 2
      ? [allPeriods[0], allPeriods[1]]
      : [allPeriods[0], allPeriods[0]];

    // Region totals for the current period
    const totals: Record<string, number> = {};
    data
      .filter((d) => d.period_year_month === curPeriod)
      .forEach((d) => {
        totals[d.region] = (totals[d.region] || 0) + d.item_count;
      });

    // Region totals for the comparison period (for MoM calculation)
    const comparisonTotals: Record<string, number> = {};
    data
      .filter((d) => d.period_year_month === compPeriod)
      .forEach((d) => {
        comparisonTotals[d.region] = (comparisonTotals[d.region] || 0) + d.item_count;
      });

    const buildChart = (regionName: string) => {
      const regionData = data.filter((d) => d.region === regionName);

      const compValues = THRESHOLD_ORDER.map((threshold) => {
        const row = regionData.find(
          (d) => d.value_threshold === threshold && d.period_year_month === compPeriod
        );
        return row?.item_count || 0;
      });

      const curValues = THRESHOLD_ORDER.map((threshold) => {
        const row = regionData.find(
          (d) => d.value_threshold === threshold && d.period_year_month === curPeriod
        );
        return row?.item_count || 0;
      });

      // X-axis labels: each threshold bucket shows both period labels underneath
      const xLabels = THRESHOLD_ORDER.map((t) => t.replace('$', 'USD '));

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
        xAxis: {
          type: 'category',
          data: xLabels,
          axisLabel: { fontSize: 12 },
        },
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
            data: compValues,
            itemStyle: { color: '#C0C0C0' },
            barWidth: '25%',
            barGap: '30%',
            barCategoryGap: '40%',
            label: { show: true, position: 'top', fontSize: 14, fontWeight: 'bold', color: '#555' },
          },
          {
            name: formatPeriod(curPeriod),
            type: 'bar',
            data: curValues,
            itemStyle: { color: ATR_COLORS.primary },
            barWidth: '25%',
            barGap: '30%',
            barCategoryGap: '40%',
            label: { show: true, position: 'top', fontSize: 14, fontWeight: 'bold', color: '#222' },
          },
        ],
      };
    };

    return { regions: allRegions, regionTotals: totals, compTotals: comparisonTotals, buildRegionChart: buildChart, currentPeriod: curPeriod };
  }, [data]);

  const regionRows = useMemo(() => buildRegionRows(regions), [regions]);

  const handleExportFullPNG = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPNG(contentRef.current, 'reconciling_items_by_region_full_visual');
  }, []);

  const handleExportFullPDF = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPDF(contentRef.current, 'reconciling_items_by_region_full_visual', {
      title: 'Reconciling Items by Region',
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
    await exportToPNG(row, `reconciling_items_by_region_${name}`);
  }, [regionRows.length]);

  const handleExportRowPDF = useCallback(async (rowIndex: number) => {
    const row = rowRefs.current[rowIndex];
    if (!row) return;
    const labels = regionRows.length === 2
      ? ['Top Row', 'Bottom Row']
      : ['Top Row', 'Middle Row', 'Bottom Row'];
    const label = labels[rowIndex] ?? `Row ${rowIndex + 1}`;
    await exportToPDF(row, `reconciling_items_by_region_${label.toLowerCase().replace(' ', '_')}`, {
      title: `Reconciling Items by Region - ${label}`,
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
      title="Reconciling Items by Region"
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
          <span className="text-xs text-gray-400">
            Count of Reconciling Items by Region and Amount Grouping (Absolute Value, USD Equivalent)
          </span>
          <ExportPanel disabled={loading || !regions.length} items={exportItems} />
        </div>
      }
    >
      <div className="space-y-5" ref={contentRef}>
        {/* Region Charts Grid - each region has its own total + MoM + chart */}
        {regionRows.map((rowRegions, rowIndex) => (
          <div
            key={`region-row-${rowIndex + 1}`}
            ref={(el) => {
              rowRefs.current[rowIndex] = el;
            }}
            className={`grid ${getRowGridClass(rowRegions.length)} gap-4`}
          >
            {rowRegions.map((region) => {
            const curTotal = regionTotals[region] || 0;
            const compTotal = compTotals[region] || 0;
            const momDelta = curTotal - compTotal;
            const isPositive = momDelta > 0;
            const isNegative = momDelta < 0;
            const isNeutral = momDelta === 0;

            return (
            <div key={region} className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm">
              {/* Header boxes: MoM Delta + Total side by side */}
              <div className="flex gap-2 mb-2">
                {/* MoM Delta box */}
                <div className={`flex-1 text-center border rounded-md py-2 ${
                  isPositive ? 'bg-gradient-to-r from-red-50 to-white border-red-200' :
                  isNegative ? 'bg-gradient-to-r from-green-50 to-white border-green-200' :
                  'bg-gradient-to-r from-gray-50 to-white border-gray-200'
                }`}>
                  <div className="text-[11px] text-gray-500 uppercase tracking-wide font-semibold">MoM Change</div>
                  <div className="flex items-center justify-center gap-1">
                    {/* Arrow indicator */}
                    <span className={`text-xl ${
                      isPositive ? 'text-red-500' :
                      isNegative ? 'text-green-500' :
                      'text-gray-400'
                    }`}>
                      {isPositive ? '▲' : isNegative ? '▼' : '—'}
                    </span>
                    <span className={`text-xl font-bold ${
                      isPositive ? 'text-red-600' :
                      isNegative ? 'text-green-600' :
                      'text-gray-600'
                    }`}>
                      {isNeutral ? '0' : isPositive ? `+${formatNumber(momDelta)}` : formatNumber(momDelta)}
                    </span>
                  </div>
                </div>
                {/* Total box */}
                <div className="flex-1 text-center bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-2">
                  <div className="text-[11px] text-teal-700 uppercase tracking-wide font-semibold">Total</div>
                  <div className="text-xl font-bold text-gray-900">
                    {formatNumber(curTotal)}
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
      </div>
    </CardWrapper>
  );
};

export default RecItemsByRegionAmountCard;
