/**
 * Late Reconciliations Trend Card
 * Stacked bar + line combo chart showing late reconciliations by region over time
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber, formatPeriod } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchLateByRegion } from '../../services/atrAnalyticsApi';
import type { ATRFilters, TrendDataRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

// Color palette for regions - reds/oranges for late items
const LATE_COLORS = [
  '#E74C3C', '#C0392B', '#FF6B6B', '#E55039', '#FA983A', 
  '#F8B500', '#D35400', '#E91E63', '#CD6133', '#F39C12',
  '#B71C1C', '#F44336', '#FF5722', '#E64A19', '#D84315'
];

const LateReconsTrendCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<TrendDataRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchLateByRegion(filters);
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
      itemStyle: { color: LATE_COLORS[idx % LATE_COLORS.length] },
    }));

    // Add total line
    const totals = periods.map(p => 
      dimensions.reduce((sum, dim) => sum + (dataMap.get(`${p}-${dim}`) || 0), 0)
    );
    series.push({
      name: 'Total Late',
      type: 'line',
      data: totals,
      itemStyle: { color: ATR_COLORS.danger },
      // @ts-expect-error - ECharts specific properties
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
        data: [...dimensions, 'Total Late'], 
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
    <CardWrapper title="Count of Late Reconciliations by Region" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: 400 }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default LateReconsTrendCard;
