/**
 * Open Reconciliations Queue Card
 * Shows open reconciliations grouped by preparer with status breakdown
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber } from './atrUtils';
import { fetchOpenQueue } from '../../services/atrAnalyticsApi';
import type { ATRFilters, OpenQueueRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const STATUS_COLORS: Record<string, string> = {
  'With Preparer': '#0E7490',        // Teal-600
  'With Reviewer Level 1': '#0369A1', // Blue-700
  'With Reviewer Level 2': '#1E40AF', // Indigo-800
  'Open': '#7C3AED',                  // Violet-600
  'Rejected': '#DC2626',              // Red-600
};

const OpenQueueCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<OpenQueueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchOpenQueue(filters, 15);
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

    // Group by preparer and aggregate by status
    const preparerMap = new Map<string, Record<string, number>>();
    data.forEach((row) => {
      const preparer = row.preparer || 'Unknown';
      if (!preparerMap.has(preparer)) {
        preparerMap.set(preparer, {});
      }
      const map = preparerMap.get(preparer)!;
      map[row.status_detailed] = (map[row.status_detailed] || 0) + row.count;
    });

    // Sort by total count descending
    const sorted = [...preparerMap.entries()]
      .map(([preparer, statusCounts]) => ({
        preparer,
        statusCounts,
        total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    const preparers = sorted.map((d) => d.preparer);
    const statuses = ['With Preparer', 'With Reviewer Level 1', 'With Reviewer Level 2'];

    const series = statuses.map((status) => ({
      name: status,
      type: 'bar' as const,
      stack: 'total',
      data: sorted.map((d) => d.statusCounts[status] || 0),
      itemStyle: { color: STATUS_COLORS[status] || ATR_COLORS.tertiary },
      emphasis: { focus: 'series' as const },
    }));

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { axisValueLabel: string; seriesName: string; value: number; marker: string }[]) => {
          const preparer = params[0]?.axisValueLabel || '';
          let content = `<strong>${preparer}</strong><br/>`;
          let total = 0;
          params.forEach((p) => {
            if (p.value > 0) {
              content += `${p.marker} ${p.seriesName}: ${formatNumber(p.value)}<br/>`;
              total += p.value;
            }
          });
          content += `<strong>Total: ${formatNumber(total)}</strong>`;
          return content;
        },
      },
      legend: { data: statuses, bottom: 0 },
      grid: { left: 120, right: 50, top: 10, bottom: 50 },
      xAxis: { type: 'value', axisLabel: { formatter: (v: number) => formatNumber(v) } },
      yAxis: {
        type: 'category',
        data: preparers,
        inverse: true,
        axisLabel: { width: 100, overflow: 'truncate', ellipsis: '...' },
      },
      series,
    };
  }, [data]);

  const chartHeight = Math.max(300, Math.min(data.length, 10) * 35 + 100);

  return (
    <CardWrapper title="Open Reconciliations in Queue" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: chartHeight }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No open reconciliations</div>
      )}
    </CardWrapper>
  );
};

export default OpenQueueCard;
