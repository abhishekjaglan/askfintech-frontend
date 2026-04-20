/**
 * Aging Region Summary Card
 * Shows count of reconciling items by region and aging buckets.
 * All regions derived dynamically from data.
 * Includes % items aged 60+ days per region.
 * Split aging buckets: 0-30, 31-60, 61-90, 91-180, 180+ (audit requirement).
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber, formatPeriod } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchAgingRegionSummary } from '../../services/atrAnalyticsApi';
import type { ATRFilters, AgingRegionSummaryRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
  comparePeriod?: number;
}

const AgingRegionSummaryCard: React.FC<Props> = ({ filters, comparePeriod }) => {
  const [data, setData] = useState<AgingRegionSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchAgingRegionSummary(filters, comparePeriod);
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

  const { regions, periods, pctAged60Plus, buildRegionChart } = useMemo(() => {
    if (!data.length)
      return {
        regions: [],
        periods: [] as number[],
        pctAged60Plus: {} as Record<string, number | null>,
        buildRegionChart: () => ({}),
      };

    const allRegions = [...new Set(data.map((d) => d.region))].sort();
    const allPeriods = [...new Set(data.map((d) => d.period_year_month))].sort((a, b) => a - b);
    const [compPeriod, curPeriod] =
      allPeriods.length >= 2 ? [allPeriods[0], allPeriods[1]] : [allPeriods[0], allPeriods[0]];

    // % aged 60+ for the current period
    const curData = data.filter((d) => d.period_year_month === curPeriod);
    const regionPcts: Record<string, number | null> = {};
    allRegions.forEach((region) => {
      const row = curData.find((d) => d.region === region);
      regionPcts[region] = row?.pct_aged_60_plus ?? null;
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
        grid: { left: 50, right: 20, top: 10, bottom: 40 },
        xAxis: { type: 'category', data: bucketLabels, axisLabel: { fontSize: 9 } },
        yAxis: { type: 'value', axisLabel: { formatter: (v: number) => formatNumber(v), fontSize: 9 } },
        series: [
          {
            name: formatPeriod(compPeriod),
            type: 'bar',
            data: getValues(compPeriod),
            itemStyle: { color: '#C0C0C0' },
            barWidth: '30%',
            label: { show: true, position: 'top', fontSize: 9, color: '#666' },
          },
          {
            name: formatPeriod(curPeriod),
            type: 'bar',
            data: getValues(curPeriod),
            itemStyle: { color: ATR_COLORS.primary },
            barWidth: '30%',
            label: { show: true, position: 'top', fontSize: 9, color: '#333' },
          },
        ],
      };
    };

    return { regions: allRegions, periods: allPeriods, pctAged60Plus: regionPcts, buildRegionChart: buildChart };
  }, [data]);

  // Determine grid columns based on number of regions
  const gridCols =
    regions.length <= 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : regions.length <= 6
      ? 'grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-2 lg:grid-cols-4';

  return (
    <CardWrapper
      title="Aging Items Summary"
      loading={loading}
      error={error}
      headerRight={
        <span className="text-xs text-gray-400">Count of Reconciling Items by Region and Aging</span>
      }
    >
      <div className="space-y-4">
        {/* % Aged 60+ Days Row */}
        {regions.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {regions.map((region) => {
              const val = pctAged60Plus[region];
              const num = val !== null && val !== undefined ? Number(val) : null;
              return (
                <div key={region} className="bg-gray-50 rounded-lg p-3 text-center flex-1 min-w-[120px]">
                  <div className="text-xs text-gray-500 uppercase truncate">% 60+ {region}</div>
                  <div className="text-xl font-bold text-gray-900">
                    {num !== null && !isNaN(num) ? `${num.toFixed(2)}%` : '--'}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Region Charts Grid */}
        <div className={`grid ${gridCols} gap-4`}>
          {regions.map((region) => (
            <div key={region} className="border border-gray-100 rounded-lg p-2">
              <h5 className="text-center text-sm font-semibold text-gray-700 mb-2">{region}</h5>
              {data.filter((d) => d.region === region).length > 0 ? (
                <ReactECharts option={buildRegionChart(region)} style={{ height: 200 }} notMerge />
              ) : (
                <div className="h-[200px] flex items-center justify-center text-gray-400 text-sm">
                  No data
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Legend */}
        {periods.length >= 2 && (
          <div className="flex justify-center gap-6 text-xs text-gray-500">
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-gray-400"></span>
              <span>{formatPeriod(periods[0])}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded" style={{ backgroundColor: ATR_COLORS.primary }}></span>
              <span>{formatPeriod(periods[1])}</span>
            </div>
          </div>
        )}

        <div className="text-xs text-gray-400 text-center italic">
          Note: For audit needs, 91+ aging can be further split into 91-180 and 180+ in detailed reports.
        </div>
      </div>
    </CardWrapper>
  );
};

export default AgingRegionSummaryCard;
