/**
 * Pct Reconciliations Closed Card
 * Horizontal bar chart showing % reconciliations closed by organizational unit
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS } from './atrUtils';
import { fetchPctClosed } from '../../services/atrAnalyticsApi';
import type { ATRFilters, PctClosedRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const PctClosedCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<PctClosedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchPctClosed(filters);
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

    // Sort by pct_closed ascending so highest is at top (inverse y-axis)
    const sorted = [...data].sort((a, b) => Number(a.pct_closed) - Number(b.pct_closed));
    const orgUnits = sorted.map((d) => d.organizational_unit || 'Unknown');
    const pctValues = sorted.map((d) => Number(d.pct_closed));

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { axisValueLabel: string; value: number }[]) => {
          const item = params[0];
          const val = Number(item.value) || 0;
          return `<strong>${item.axisValueLabel}</strong><br/>${val.toFixed(1)}% Closed`;
        },
      },
      grid: { left: 120, right: 40, top: 10, bottom: 20, containLabel: true },
      xAxis: {
        type: 'value',
        max: 100,
        axisLabel: { formatter: '{value}%' },
      },
      yAxis: {
        type: 'category',
        data: orgUnits,
        inverse: true,
        axisLabel: { width: 100, overflow: 'truncate' },
      },
      series: [
        {
          name: '% Closed',
          type: 'bar',
          data: pctValues,
          itemStyle: {
            color: (params: { value: number }) => {
              const val = params.value;
              if (val >= 90) return ATR_COLORS.closed;
              if (val >= 70) return ATR_COLORS.warning;
              return ATR_COLORS.open;
            },
          },
          label: {
            show: true,
            position: 'right',
            formatter: '{c}%',
            fontSize: 10,
          },
        },
      ],
    };
  }, [data]);

  const chartHeight = Math.max(250, data.length * 28 + 60);

  return (
    <CardWrapper title="% Reconciliations Closed by Org Unit" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: chartHeight }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default PctClosedCard;
