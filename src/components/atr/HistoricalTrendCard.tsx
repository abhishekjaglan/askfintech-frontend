/**
 * Historical Trend Card
 * Stacked bar + line combo chart showing reconciliations by region over time with % closed line
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber, formatPeriod } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchReconsByRegion } from '../../services/atrAnalyticsApi';
import type { ATRFilters, TrendDataRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

// Color palette for regions/dimensions
const REGION_COLORS = [
  '#2D3142', '#4F5D75', '#4ECDC4', '#FF6B6B', '#45B7D1', 
  '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
  '#BB8FCE', '#85C1E9', '#F8B500', '#E74C3C', '#3498DB'
];

const HistoricalTrendCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<TrendDataRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchReconsByRegion(filters);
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

  const chartOption = useMemo(() => {
    if (!data.length) return {};

    // Get unique periods and dimensions
    const periodsSet = new Set<number>();
    const dimensionsSet = new Set<string>();
    data.forEach(d => {
      periodsSet.add(d.period_year_month);
      dimensionsSet.add(d.dimension);
    });

    const periods = Array.from(periodsSet).sort((a, b) => a - b);
    const dimensions = Array.from(dimensionsSet).sort();

    // Build data map for quick lookup
    const dataMap = new Map<string, number>();
    data.forEach(d => {
      dataMap.set(`${d.period_year_month}-${d.dimension}`, d.count);
    });

    // Create series for each dimension (stacked bars)
    const series = dimensions.map((dim, idx) => ({
      name: dim,
      type: 'bar',
      stack: 'total',
      data: periods.map(p => dataMap.get(`${p}-${dim}`) || 0),
      itemStyle: { color: REGION_COLORS[idx % REGION_COLORS.length] },
    }));

    // Add total line
    const totals = periods.map(p => 
      dimensions.reduce((sum, dim) => sum + (dataMap.get(`${p}-${dim}`) || 0), 0)
    );
    series.push({
      name: 'Total',
      type: 'line',
      data: totals,
      itemStyle: { color: ATR_COLORS.primary },
      // @ts-ignore - ECharts specific properties
      lineStyle: { width: 2 },
      symbol: 'circle',
      symbolSize: 6,
    });

    return {
      tooltip: {
        trigger: 'axis',
        formatter: (params: EChartsTooltipParam[]) => {
          const period = params[0]?.axisValueLabel || '';
          let content = `<strong>${period}</strong><br/>`;
          // Sort by value descending for tooltip
          const sorted = [...params].sort((a, b) => (b.value as number) - (a.value as number));
          sorted.forEach((p: EChartsTooltipParam) => {
            content += `${p.marker} ${p.seriesName}: ${formatNumber(p.value as number)}<br/>`;
          });
          return content;
        },
      },
      legend: { 
        type: 'scroll',
        data: [...dimensions, 'Total'], 
        bottom: 0,
        textStyle: { fontSize: 10 }
      },
      grid: { left: 60, right: 20, top: 20, bottom: 80 },
      xAxis: { 
        type: 'category', 
        data: periods.map(p => formatPeriod(String(p))), 
        axisLabel: { rotate: 45, fontSize: 10 } 
      },
      yAxis: {
        type: 'value',
        name: 'Count',
        axisLabel: { formatter: (v: number) => formatNumber(v) },
      },
      series,
    };
  }, [data]);

  return (
    <CardWrapper title="Total Count Reconciliations by Region" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: 400 }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default HistoricalTrendCard;
