/**
 * Reconciling Items by Region and Amount Card
 * Grouped bar chart showing items count by region, amount grouping, and month
 * Dynamically resolves current vs comparison period.
 * All regions from data are shown with thin bars.
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber, formatPeriod } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchItemsByRegionAmount } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ItemsByRegionAmountRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
  comparePeriod?: number;
}

const THRESHOLD_ORDER = ['$<10K', '$>10K<100K', '$>100K'];
const THRESHOLD_COLORS: Record<string, [string, string]> = {
  '$<10K': ['#b0b0b0', '#1a7a6d'],
  '$>10K<100K': ['#cccccc', '#2da99a'],
  '$>100K': ['#e0e0e0', '#5cc4b6'],
};

const RecItemsByRegionAmountCard: React.FC<Props> = ({ filters, comparePeriod }) => {
  const [data, setData] = useState<ItemsByRegionAmountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchItemsByRegionAmount(filters, comparePeriod);
        if (!cancelled) setData(result);
      } catch (err: unknown) {
        if (!cancelled) setError((err as Error)?.message || 'Failed to load data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadData();
    return () => { cancelled = true; };
  }, [filters, comparePeriod]);

  const { regions, periods, regionTotals, chartOption } = useMemo(() => {
    if (!data.length)
      return { regions: [], periods: [], regionTotals: {} as Record<string, number>, chartOption: {} };

    // Derive unique regions and periods from data
    const allRegions = [...new Set(data.map((d) => d.region))].sort();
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

    // Build series: for each threshold, a comp-period bar (gray) and a current-period bar (teal)
    const series: any[] = [];

    THRESHOLD_ORDER.forEach((threshold) => {
      const [compColor, curColor] = THRESHOLD_COLORS[threshold] || ['#ccc', ATR_COLORS.primary];

      const compData = allRegions.map((region) => {
        const row = data.find(
          (d) => d.region === region && d.value_threshold === threshold && d.period_year_month === compPeriod
        );
        return row?.item_count || 0;
      });

      const curData = allRegions.map((region) => {
        const row = data.find(
          (d) => d.region === region && d.value_threshold === threshold && d.period_year_month === curPeriod
        );
        return row?.item_count || 0;
      });

      series.push({
        name: `${formatPeriod(compPeriod)} ${threshold}`,
        type: 'bar',
        data: compData,
        itemStyle: { color: compColor },
        barWidth: 8,
        label: { show: true, position: 'top', fontSize: 9, color: '#888' },
      });

      series.push({
        name: `${formatPeriod(curPeriod)} ${threshold}`,
        type: 'bar',
        data: curData,
        itemStyle: { color: curColor },
        barWidth: 8,
        label: { show: true, position: 'top', fontSize: 9, color: '#333' },
      });
    });

    const option = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: EChartsTooltipParam[]) => {
          const region = params[0]?.axisValueLabel || '';
          let content = `<strong>${region}</strong><br/>`;
          params.forEach((p: EChartsTooltipParam) => {
            if ((p.value as number) > 0) {
              content += `${p.marker} ${p.seriesName}: ${formatNumber(p.value as number)}<br/>`;
            }
          });
          return content;
        },
      },
      legend: {
        data: series.map((s) => s.name),
        bottom: 0,
        type: 'scroll',
        textStyle: { fontSize: 9 },
      },
      grid: { left: 60, right: 20, top: 40, bottom: 70 },
      xAxis: {
        type: 'category',
        data: allRegions,
        axisLabel: { fontSize: 10, rotate: allRegions.length > 5 ? 20 : 0 },
      },
      yAxis: {
        type: 'value',
        name: 'Count of Reconciling Items',
        nameLocation: 'middle',
        nameGap: 45,
        axisLabel: { formatter: (v: number) => formatNumber(v) },
      },
      series,
    };

    return { regions: allRegions, periods: allPeriods, regionTotals: totals, chartOption: option };
  }, [data]);

  const curPeriod = periods.length >= 2 ? periods[1] : periods[0];

  return (
    <CardWrapper
      title="Reconciling Items by Region"
      loading={loading}
      error={error}
      headerRight={
        <span className="text-xs text-gray-400">
          Count of Reconciling Items by Region and Amount Grouping (Absolute Value)
        </span>
      }
    >
      <div className="space-y-4">
        {/* Region Totals Row */}
        {regions.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {regions.map((region) => (
              <div
                key={region}
                className="bg-gray-50 rounded-lg p-3 text-center flex-1 min-w-[100px]"
              >
                <div className="text-xs text-gray-500 uppercase truncate">{region}</div>
                <div className="text-lg font-bold text-gray-900">
                  {formatNumber(regionTotals[region] || 0)}
                </div>
                {curPeriod && (
                  <div className="text-[10px] text-gray-400">{formatPeriod(curPeriod)}</div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Chart */}
        {data.length > 0 ? (
          <ReactECharts option={chartOption} style={{ height: 380 }} notMerge />
        ) : (
          <div className="text-center text-gray-500 py-8">No data available</div>
        )}

        {/* Legend explanation */}
        {periods.length >= 2 && (
          <div className="flex justify-center gap-6 text-xs text-gray-500">
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-gray-400"></span>
              <span>{formatPeriod(periods[0])}</span>
            </div>
            <div className="flex items-center gap-1">
              <span
                className="w-3 h-3 rounded"
                style={{ backgroundColor: ATR_COLORS.primary }}
              ></span>
              <span>{formatPeriod(periods[1])}</span>
            </div>
          </div>
        )}
      </div>
    </CardWrapper>
  );
};

export default RecItemsByRegionAmountCard;
