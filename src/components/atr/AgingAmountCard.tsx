/**
 * Aging Amount Card
 * Stacked bar chart showing aging bucket distribution by region (amount)
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatCurrency, pivotForStackedChart } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchAgingAmount } from '../../services/atrAnalyticsApi';
import type { ATRFilters, AgingAmountRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const AgingAmountCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<AgingAmountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchAgingAmount(filters);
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

    const pivoted = pivotForStackedChart(data as unknown as Record<string, unknown>[], 'region', 'aging_bucket', 'abs_amount');
    const agingBuckets = ['Current', '1-30 Days', '31-60 Days', '61-90 Days', '91-180 Days', '180+ Days'];
    const colors = [ATR_COLORS.current, ATR_COLORS.aging1, ATR_COLORS.aging2, ATR_COLORS.aging3, ATR_COLORS.aging4, ATR_COLORS.aging5];

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: EChartsTooltipParam[]) => {
          const region = params[0]?.axisValueLabel || '';
          let content = `<strong>${region}</strong><br/>`;
          params.forEach((p: EChartsTooltipParam) => {
            content += `${p.marker} ${p.seriesName}: ${formatCurrency(p.value as number)}<br/>`;
          });
          return content;
        },
      },
      legend: { data: agingBuckets, bottom: 0, type: 'scroll' },
      grid: { left: 100, right: 20, top: 10, bottom: 50 },
      xAxis: { type: 'category', data: pivoted.categories, axisLabel: { rotate: 30 } },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => formatCurrency(v, true) } },
      series: agingBuckets.map((bucket, i) => ({
        name: bucket,
        type: 'bar',
        stack: 'total',
        data: pivoted.series[bucket] || [],
        itemStyle: { color: colors[i] },
        emphasis: { focus: 'series' },
      })),
    };
  }, [data]);

  return (
    <CardWrapper title="Aging by Region (Amount)" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: 350 }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default AgingAmountCard;
