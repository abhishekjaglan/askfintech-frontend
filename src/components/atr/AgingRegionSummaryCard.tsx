/**
 * Aging Region Summary Card
 * Shows count of reconciling items by region and aging buckets
 * Includes % items aged 60+ days per region
 * Split aging buckets: 0-30, 31-60, 61-90, 91-180, 180+ (as per audit requirement)
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchAgingRegionSummary } from '../../services/atrAnalyticsApi';
import type { ATRFilters, AgingRegionSummaryRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const AgingRegionSummaryCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<AgingRegionSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchAgingRegionSummary(filters);
        if (!cancelled) setData(result);
      } catch (err: unknown) {
        if (!cancelled) setError((err as Error)?.message || 'Failed to load data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadData();
    return () => { cancelled = true; };
  }, [filters]);

  // Calculate % aged 60+ per region (Feb 26)
  const pctAged60Plus = useMemo(() => {
    const feb26Data = data.filter((d) => d.period_year_month === 202602);
    const regionPcts: Record<string, number | null> = {};
    
    // Get unique regions
    const regions = [...new Set(feb26Data.map((d) => d.region))];
    regions.forEach((region) => {
      const regionRow = feb26Data.find((d) => d.region === region);
      regionPcts[region] = regionRow?.pct_aged_60_plus ?? null;
    });
    
    return regionPcts;
  }, [data]);

  // Build chart for each region
  const buildRegionChart = (regionName: string) => {
    const regionData = data.filter((d) => d.region === regionName);
    const agingBuckets = ['0-30', '31-60', '61-90', '91-180', '180+'];
    const bucketLabels = ['0-30', '31-60', '61-90', '91+'];  // Combined 91-180 and 180+ for display as 91+
    
    // For chart, we'll show 91+ as combined but track separately
    const jan26Data = agingBuckets.map((bucket) => {
      const row = regionData.find((d) => d.aging_bucket === bucket && d.period_year_month === 202601);
      return row?.item_count || 0;
    });
    
    const feb26Data = agingBuckets.map((bucket) => {
      const row = regionData.find((d) => d.aging_bucket === bucket && d.period_year_month === 202602);
      return row?.item_count || 0;
    });

    // Combine 91-180 and 180+ into 91+
    const jan26Combined = [jan26Data[0], jan26Data[1], jan26Data[2], jan26Data[3] + jan26Data[4]];
    const feb26Combined = [feb26Data[0], feb26Data[1], feb26Data[2], feb26Data[3] + feb26Data[4]];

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
      xAxis: {
        type: 'category',
        data: bucketLabels,
        axisLabel: { fontSize: 9 },
      },
      yAxis: {
        type: 'value',
        axisLabel: { formatter: (v: number) => formatNumber(v), fontSize: 9 },
      },
      series: [
        {
          name: 'Jan 26',
          type: 'bar',
          data: jan26Combined,
          itemStyle: { color: '#C0C0C0' },
          barWidth: '30%',
          label: {
            show: true,
            position: 'top',
            fontSize: 9,
            color: '#666',
          },
        },
        {
          name: 'Feb 26',
          type: 'bar',
          data: feb26Combined,
          itemStyle: { color: ATR_COLORS.primary },
          barWidth: '30%',
          label: {
            show: true,
            position: 'top',
            fontSize: 9,
            color: '#333',
          },
        },
      ],
    };
  };

  const regions = ['NAMER', 'EUROPE', 'APAC', 'MEA'];

  return (
    <CardWrapper
      title="Aging Items Summary"
      loading={loading}
      error={error}
      headerRight={<span className="text-xs text-gray-400">Count of Reconciling Items by Region and Aging</span>}
    >
      <div className="space-y-4">
        {/* % Aged 60+ Days Row */}
        <div className="grid grid-cols-4 gap-4">
          {regions.map((region) => {
            const pctValue = pctAged60Plus[region];
            const numericPct = pctValue !== null && pctValue !== undefined ? Number(pctValue) : null;
            return (
              <div key={region} className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="text-xs text-gray-500 uppercase">% items aged 60+ Days for {region}</div>
                <div className="text-2xl font-bold text-gray-900">
                  {numericPct !== null && !isNaN(numericPct)
                    ? `${numericPct.toFixed(2)}%`
                    : '--'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Region Charts Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
        <div className="flex justify-center gap-6 text-xs text-gray-500">
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-gray-400"></span>
            <span>Jan 26</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded" style={{ backgroundColor: ATR_COLORS.primary }}></span>
            <span>Feb 26</span>
          </div>
        </div>

        {/* Note about 91+ split */}
        <div className="text-xs text-gray-400 text-center italic">
          Note: For audit needs, 91+ aging can be further split into 91-180 and 180+ in detailed reports.
        </div>
      </div>
    </CardWrapper>
  );
};

export default AgingRegionSummaryCard;
