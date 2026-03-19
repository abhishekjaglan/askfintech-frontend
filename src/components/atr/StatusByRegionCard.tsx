/**
 * Status By Region Card
 * Stacked horizontal bar chart showing reconciliation status by region
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchStatusByRegion } from '../../services/atrAnalyticsApi';
import type { ATRFilters, StatusByDimensionRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const StatusByRegionCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<StatusByDimensionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchStatusByRegion(filters);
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

    // Aggregate counts by dimension (region) and status
    const agg = new Map<string, { closed: number; open: number }>();
    for (const row of data) {
      const dim = row.dimension || 'Unknown';
      if (!agg.has(dim)) agg.set(dim, { closed: 0, open: 0 });
      const entry = agg.get(dim)!;
      const status = (row.status_detailed || '').toLowerCase();
      if (status === 'closed' || status.includes('closed')) {
        entry.closed += row.count;
      } else {
        entry.open += row.count;
      }
    }

    const aggregated = [...agg.entries()].map(([dim, counts]) => ({
      region: dim,
      closed_count: counts.closed,
      open_count: counts.open,
    }));

    const sorted = aggregated.sort(
      (a, b) => (b.closed_count + b.open_count) - (a.closed_count + a.open_count)
    );

    const regions = sorted.map((d) => d.region);
    const closedCounts = sorted.map((d) => d.closed_count);
    const openCounts = sorted.map((d) => d.open_count);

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
          const total = params.reduce((sum: number, p: EChartsTooltipParam) => sum + (p.value as number), 0);
          content += `<strong>Total: ${formatNumber(total)}</strong>`;
          return content;
        },
      },
      legend: { data: ['Closed', 'Open'], bottom: 0 },
      grid: { left: 80, right: 20, top: 10, bottom: 40, containLabel: true },
      xAxis: {
        type: 'value',
        axisLabel: { formatter: (v: number) => formatNumber(v) },
      },
      yAxis: {
        type: 'category',
        data: regions,
        inverse: true,
        axisLabel: { width: 70, overflow: 'truncate' },
      },
      series: [
        { name: 'Closed', type: 'bar', stack: 'total', data: closedCounts, itemStyle: { color: ATR_COLORS.closed } },
        { name: 'Open', type: 'bar', stack: 'total', data: openCounts, itemStyle: { color: ATR_COLORS.open } },
      ],
    };
  }, [data]);

  const chartHeight = Math.max(250, data.length * 32 + 80);

  return (
    <CardWrapper title="Status by Region" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: chartHeight }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default StatusByRegionCard;
