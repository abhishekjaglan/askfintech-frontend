/**
 * Items By Org Unit Card
 * Horizontal bar chart showing reconciling items count by organizational unit
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber } from './atrUtils';
import type { EChartsTooltipParam, EChartsLabelParam } from './echartsTypes';
import { fetchItemsByOrgUnit } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ItemsByDimensionRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const ItemsByOrgUnitCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<ItemsByDimensionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchItemsByOrgUnit(filters);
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

    const sorted = [...data].sort((a, b) => a.item_count - b.item_count);
    const orgUnits = sorted.map((d) => d.dimension_value || 'Unknown');
    const counts = sorted.map((d) => d.item_count);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: EChartsTooltipParam[]) => {
          const item = params[0];
          return `<strong>${item.axisValueLabel}</strong><br/>Items: ${formatNumber(item.value as number)}`;
        },
      },
      grid: { left: 120, right: 50, top: 10, bottom: 20 },
      xAxis: {
        type: 'value',
        axisLabel: { formatter: (v: number) => formatNumber(v) },
      },
      yAxis: {
        type: 'category',
        data: orgUnits,
        inverse: true,
        axisLabel: { width: 100, overflow: 'truncate' },
      },
      series: [{
        name: 'Items',
        type: 'bar',
        data: counts,
        itemStyle: { color: ATR_COLORS.primary },
        label: { show: true, position: 'right', formatter: (p: EChartsLabelParam) => formatNumber(p.value as number), fontSize: 10 },
      }],
    };
  }, [data]);

  const chartHeight = Math.max(250, data.length * 28 + 60);

  return (
    <CardWrapper title="Items by Organizational Unit" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: chartHeight }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default ItemsByOrgUnitCard;
