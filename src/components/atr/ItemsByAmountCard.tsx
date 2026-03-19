/**
 * Rec Items By Amount Card
 * Horizontal bar chart showing reconciling items total amount by organizational unit
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatCurrency } from './atrUtils';
import type { EChartsTooltipParam, EChartsLabelParam } from './echartsTypes';
import { fetchItemsByAmount } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ItemsByDimensionRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const ItemsByAmountCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<ItemsByDimensionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchItemsByAmount(filters);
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

    const sorted = [...data].sort((a, b) => a.total_amount - b.total_amount);
    const orgUnits = sorted.map((d) => d.dimension_value || 'Unknown');
    const amounts = sorted.map((d) => d.total_amount);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: EChartsTooltipParam[]) => {
          const item = params[0];
          return `<strong>${item.axisValueLabel}</strong><br/>Amount: ${formatCurrency(item.value as number)}`;
        },
      },
      grid: { left: 120, right: 60, top: 10, bottom: 20 },
      xAxis: {
        type: 'value',
        axisLabel: { formatter: (v: number) => formatCurrency(v, true) },
      },
      yAxis: {
        type: 'category',
        data: orgUnits,
        inverse: true,
        axisLabel: { width: 100, overflow: 'truncate' },
      },
      series: [{
        name: 'Amount',
        type: 'bar',
        data: amounts,
        itemStyle: { color: ATR_COLORS.secondary },
        label: { show: true, position: 'right', formatter: (p: EChartsLabelParam) => formatCurrency(p.value as number, true), fontSize: 10 },
      }],
    };
  }, [data]);

  const chartHeight = Math.max(250, data.length * 28 + 60);

  return (
    <CardWrapper title="Items by Amount (Org Unit)" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: chartHeight }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default ItemsByAmountCard;
