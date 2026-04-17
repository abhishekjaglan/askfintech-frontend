/**
 * Reconciling Items by Region and Amount Card
 * Grouped bar chart showing items count by region, amount grouping, and month
 * Jan 26 vs Feb 26 comparison with CATM shown separately
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchItemsByRegionAmount } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ItemsByRegionAmountRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const RecItemsByRegionAmountCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<ItemsByRegionAmountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchItemsByRegionAmount(filters);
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

  // Process data for NCR regions (NAMER, EUROPE, APAC)
  const { ncrData, catmTotal, regionTotals } = useMemo(() => {
    const ncrRows = data.filter((d) => d.source === 'NCR');
    const catmRows = data.filter((d) => d.source === 'CATM');
    
    // Calculate region totals for Feb 26
    const totals: Record<string, number> = {};
    ncrRows
      .filter((d) => d.period_year_month === 202602)
      .forEach((d) => {
        totals[d.region] = (totals[d.region] || 0) + d.item_count;
      });
    
    // Calculate CATM total for Feb 26
    const catmFebTotal = catmRows
      .filter((d) => d.period_year_month === 202602)
      .reduce((sum, d) => sum + d.item_count, 0);
    
    return {
      ncrData: ncrRows,
      catmTotal: catmFebTotal,
      regionTotals: totals,
    };
  }, [data]);

  // Group chart by region and threshold
  const chartOption = useMemo(() => {
    if (!ncrData.length) return {};

    const regions = ['NAMER', 'EUROPE', 'APAC'];
    const thresholds = ['$<10K', '$>10K<100K', '$>100K'];
    
    // Build series data
    const series: any[] = [];
    
    thresholds.forEach((threshold, _thresholdIdx) => {
      // Jan 26 data
      const jan26Data = regions.map((region) => {
        const row = ncrData.find(
          (d) => d.region === region && d.value_threshold === threshold && d.period_year_month === 202601
        );
        return row?.item_count || 0;
      });
      
      // Feb 26 data
      const feb26Data = regions.map((region) => {
        const row = ncrData.find(
          (d) => d.region === region && d.value_threshold === threshold && d.period_year_month === 202602
        );
        return row?.item_count || 0;
      });
      
      // Jan 26 series (light gray)
      series.push({
        name: `Jan 26 ${threshold}`,
        type: 'bar',
        data: jan26Data,
        itemStyle: { color: '#C0C0C0' },
        barWidth: '15%',
        barGap: '10%',
        label: {
          show: true,
          position: 'top',
          fontSize: 10,
          color: '#666',
        },
      });
      
      // Feb 26 series (dark teal)
      series.push({
        name: `Feb 26 ${threshold}`,
        type: 'bar',
        data: feb26Data,
        itemStyle: { color: ATR_COLORS.primary },
        barWidth: '15%',
        barGap: '10%',
        label: {
          show: true,
          position: 'top',
          fontSize: 10,
          color: '#333',
        },
      });
    });

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: EChartsTooltipParam[]) => {
          const region = params[0]?.axisValueLabel || '';
          let content = `<strong>${region}</strong><br/>`;
          params.forEach((p: EChartsTooltipParam) => {
            content += `${p.marker} ${p.seriesName}: ${formatNumber(p.value as number)}<br/>`;
          });
          return content;
        },
      },
      legend: {
        data: thresholds.flatMap((t) => [`Jan 26 ${t}`, `Feb 26 ${t}`]),
        bottom: 0,
        type: 'scroll',
        textStyle: { fontSize: 10 },
      },
      grid: { left: 60, right: 20, top: 80, bottom: 60 },
      xAxis: {
        type: 'category',
        data: regions,
        axisLabel: { fontSize: 11 },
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
  }, [ncrData]);

  return (
    <CardWrapper
      title="Reconciling Items by Region"
      loading={loading}
      error={error}
      headerRight={<span className="text-xs text-gray-400">Count of Reconciling Items by Region and Amount Grouping (Absolute Value)</span>}
    >
      <div className="space-y-4">
        {/* Region Totals Row */}
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-gray-50 rounded-lg p-3 text-center">
            <div className="text-xs text-gray-500 uppercase">Total for NAMER</div>
            <div className="text-xl font-bold text-gray-900">{formatNumber(regionTotals['NAMER'] || 0)}</div>
          </div>
          <div className="bg-gray-50 rounded-lg p-3 text-center">
            <div className="text-xs text-gray-500 uppercase">Total for EUROPE</div>
            <div className="text-xl font-bold text-gray-900">{formatNumber(regionTotals['EUROPE'] || 0)}</div>
          </div>
          <div className="bg-gray-50 rounded-lg p-3 text-center">
            <div className="text-xs text-gray-500 uppercase">Total for APAC</div>
            <div className="text-xl font-bold text-gray-900">{formatNumber(regionTotals['APAC'] || 0)}</div>
          </div>
          <div className="bg-teal-50 rounded-lg p-3 text-center border border-teal-200">
            <div className="text-xs text-gray-500 uppercase">Total for CATM</div>
            <div className="text-xl font-bold text-teal-800">{formatNumber(catmTotal)}</div>
            <div className="text-xs text-gray-400 italic">*USD value of Items for CATM are N/A*</div>
          </div>
        </div>

        {/* Chart */}
        {ncrData.length > 0 ? (
          <ReactECharts option={chartOption} style={{ height: 350 }} notMerge />
        ) : (
          <div className="text-center text-gray-500 py-8">No data available</div>
        )}

        {/* Legend explanation */}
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
      </div>
    </CardWrapper>
  );
};

export default RecItemsByRegionAmountCard;
