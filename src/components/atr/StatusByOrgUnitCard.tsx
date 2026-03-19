/**
 * Status By Org Unit Card
 * Stacked horizontal bar chart showing reconciliation status breakdown by organizational unit
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber } from './atrUtils';
import { fetchStatusByOrgUnit } from '../../services/atrAnalyticsApi';
import type { ATRFilters, StatusByDimensionRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const StatusByOrgUnitCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<StatusByDimensionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchStatusByOrgUnit(filters);
        if (!cancelled) {
          setData(result);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError((err as Error)?.message || 'Failed to load data');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [filters]);

  const chartOption = useMemo(() => {
    if (!data.length) return {};

    // Aggregate counts by dimension (organizational_unit) and status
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
      organizational_unit: dim,
      closed_count: counts.closed,
      open_count: counts.open,
    }));

    // Sort by total count descending
    const sorted = aggregated.sort(
      (a, b) => (b.closed_count + b.open_count) - (a.closed_count + a.open_count)
    );

    const orgUnits = sorted.map((d) => d.organizational_unit);
    const closedCounts = sorted.map((d) => d.closed_count);
    const openCounts = sorted.map((d) => d.open_count);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        formatter: (params: any) => {
          const orgUnit = params[0]?.axisValueLabel || '';
          let content = `<strong>${orgUnit}</strong><br/>`;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          params.forEach((p: any) => {
            content += `${p.marker} ${p.seriesName}: ${formatNumber(p.value)}<br/>`;
          });
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const total = params.reduce((sum: number, p: any) => sum + p.value, 0);
          content += `<strong>Total: ${formatNumber(total)}</strong>`;
          return content;
        },
      },
      legend: {
        data: ['Closed', 'Open'],
        bottom: 0,
      },
      grid: {
        left: 120,
        right: 20,
        top: 10,
        bottom: 40,
        containLabel: true,
      },
      xAxis: {
        type: 'value',
        axisLabel: {
          formatter: (value: number) => formatNumber(value),
        },
      },
      yAxis: {
        type: 'category',
        data: orgUnits,
        inverse: true,
        axisLabel: {
          width: 100,
          overflow: 'truncate',
          ellipsis: '...',
        },
      },
      series: [
        {
          name: 'Closed',
          type: 'bar',
          stack: 'total',
          data: closedCounts,
          itemStyle: { color: ATR_COLORS.closed },
          emphasis: { focus: 'series' },
        },
        {
          name: 'Open',
          type: 'bar',
          stack: 'total',
          data: openCounts,
          itemStyle: { color: ATR_COLORS.open },
          emphasis: { focus: 'series' },
        },
      ],
    };
  }, [data]);

  const chartHeight = Math.max(300, data.length * 28 + 80);

  return (
    <CardWrapper title="Status by Organizational Unit" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts
          option={chartOption}
          style={{ height: chartHeight, width: '100%' }}
          notMerge={true}
        />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default StatusByOrgUnitCard;
