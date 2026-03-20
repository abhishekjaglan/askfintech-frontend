/**
 * Balance By Org Unit Card
 * Stacked horizontal bar chart showing balance breakdown (closed vs open) by organizational unit
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatCurrency } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchBalanceByOrgUnit } from '../../services/atrAnalyticsApi';
import type { ATRFilters, BalanceRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const BalanceByOrgUnitCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<BalanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchBalanceByOrgUnit(filters);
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

    // Sort by total balance descending
    const sorted = [...data].sort(
      (a, b) => (b.closed_balance_abs + b.open_balance_abs) - (a.closed_balance_abs + a.open_balance_abs)
    );

    const orgUnits = sorted.map((d) => d.organizational_unit || 'Unknown');
    const closedBalances = sorted.map((d) => d.closed_balance_abs);
    const openBalances = sorted.map((d) => d.open_balance_abs);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: EChartsTooltipParam[]) => {
          const orgUnit = params[0]?.axisValueLabel || '';
          let content = `<strong>${orgUnit}</strong><br/>`;
          params.forEach((p: EChartsTooltipParam) => {
            content += `${p.marker} ${p.seriesName}: ${formatCurrency(p.value as number)}<br/>`;
          });
          const total = params.reduce((sum: number, p: EChartsTooltipParam) => sum + (p.value as number), 0);
          content += `<strong>Total: ${formatCurrency(total)}</strong>`;
          return content;
        },
      },
      legend: { data: ['Closed', 'Open'], bottom: 0 },
      grid: { left: 120, right: 20, top: 10, bottom: 40 },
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
      series: [
        { name: 'Closed', type: 'bar', stack: 'total', data: closedBalances, itemStyle: { color: ATR_COLORS.closed } },
        { name: 'Open', type: 'bar', stack: 'total', data: openBalances, itemStyle: { color: ATR_COLORS.open } },
      ],
    };
  }, [data]);

  const chartHeight = Math.max(300, data.length * 28 + 80);

  return (
    <CardWrapper title="Account Balance by Org Unit" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: chartHeight }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default BalanceByOrgUnitCard;
