/**
 * Status By Org Unit Card
 * Stacked horizontal bar chart showing reconciliation status breakdown by organizational unit
 * Shows 5 statuses: With Preparer, With Reviewer Level 1, With Reviewer Level 2, Closed, Closed (Auto)
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber, STATUS_ORDER } from './atrUtils';
import { fetchStatusByOrgUnit } from '../../services/atrAnalyticsApi';
import type { ATRFilters, StatusByDimensionRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const STATUS_COLORS: Record<string, string> = {
  'With Preparer': ATR_COLORS.withPreparer,
  'With Reviewer Level 1': ATR_COLORS.withReviewer1,
  'With Reviewer Level 2': ATR_COLORS.withReviewer2,
  'Closed': ATR_COLORS.closed,
  'Closed (Auto)': ATR_COLORS.closedAuto,
};

const normalizeStatus = (status: string): string => {
  const s = status.toLowerCase().trim();
  if (s === 'closed' || s === 'closed - on time') return 'Closed';
  if (s.includes('auto') || s === 'closed (auto)') return 'Closed (Auto)';
  if (s.includes('preparer') || s === 'with preparer') return 'With Preparer';
  if (s.includes('reviewer level 1') || s.includes('reviewer 1')) return 'With Reviewer Level 1';
  if (s.includes('reviewer level 2') || s.includes('reviewer 2')) return 'With Reviewer Level 2';
  if (s.includes('closed')) return 'Closed';
  return status;
};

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

    // Aggregate counts by dimension (organizational_unit) and normalized status
    const agg = new Map<string, Record<string, number>>();
    const allStatuses = new Set<string>();
    
    for (const row of data) {
      const dim = row.dimension || 'Unknown';
      const status = normalizeStatus(row.status_detailed || 'Unknown');
      allStatuses.add(status);
      
      if (!agg.has(dim)) agg.set(dim, {});
      const entry = agg.get(dim)!;
      entry[status] = (entry[status] || 0) + row.count;
    }

    // Sort statuses in preferred order
    const statuses = STATUS_ORDER.filter(s => allStatuses.has(s));
    
    const aggregated = [...agg.entries()].map(([dim, counts]) => ({
      organizational_unit: dim,
      counts,
      total: Object.values(counts).reduce((a, b) => a + b, 0),
    }));

    // Sort by total count descending
    const sorted = aggregated.sort((a, b) => b.total - a.total);

    const orgUnits = sorted.map((d) => d.organizational_unit);

    const series = statuses.map((status) => ({
      name: status,
      type: 'bar' as const,
      stack: 'total',
      data: sorted.map((d) => d.counts[status] || 0),
      itemStyle: { color: STATUS_COLORS[status] || ATR_COLORS.tertiary },
      emphasis: { focus: 'series' as const },
    }));

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: { axisValueLabel: string; seriesName: string; value: number; marker: string }[]) => {
          const orgUnit = params[0]?.axisValueLabel || '';
          let content = `<strong>${orgUnit}</strong><br/>`;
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
      legend: {
        data: statuses,
        bottom: 0,
        type: 'scroll',
      },
      grid: {
        left: 120,
        right: 20,
        top: 10,
        bottom: 50,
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
      series,
    };
  }, [data]);

  const uniqueOrgUnits = useMemo(() => {
    const set = new Set<string>();
    data.forEach(d => set.add(d.dimension || 'Unknown'));
    return set.size;
  }, [data]);

  const chartHeight = Math.max(300, uniqueOrgUnits * 32 + 100);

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
