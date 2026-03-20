/**
 * Rejections Donut Card
 * Shows reconciliations by number of rejections (Once, Twice, 3 Times, 5+ Times)
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper, KPITile } from './shared';
import { formatNumber } from './atrUtils';
import { fetchRejections } from '../../services/atrAnalyticsApi';
import type { ATRFilters, RejectionBucketRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const REJECTION_COLORS: Record<string, string> = {
  'Once': '#006D5B',           // Teal
  'Twice': '#FFD700',          // Gold
  '3 Times': '#FFA500',        // Orange
  '5+ Times': '#DC143C',       // Red
  'Unknown': '#999999',        // Gray
};

const RejectionsDonutCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<RejectionBucketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchRejections(filters);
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

  const totalRejections = useMemo(() => {
    return data.reduce((sum, d) => sum + d.count, 0);
  }, [data]);

  const chartOption = useMemo(() => {
    if (!data.length) return {};

    const pieData = data.map((d) => ({
      name: d.bucket,
      value: d.count,
      itemStyle: { color: REJECTION_COLORS[d.bucket] || REJECTION_COLORS['Unknown'] },
    }));

    return {
      tooltip: {
        trigger: 'item',
        formatter: (params: { name: string; value: number; percent: number; marker: string }) => {
          return `${params.marker} <strong>${params.name}</strong><br/>Count: ${formatNumber(params.value)}<br/>Percent: ${params.percent}%`;
        },
      },
      legend: {
        orient: 'vertical',
        right: 10,
        top: 'center',
        formatter: (name: string) => {
          const item = pieData.find((d) => d.name === name);
          return `${name} (${formatNumber(item?.value || 0)})`;
        },
      },
      series: [
        {
          type: 'pie',
          radius: ['45%', '75%'],
          center: ['35%', '50%'],
          avoidLabelOverlap: true,
          label: { show: false },
          emphasis: {
            label: {
              show: true,
              fontSize: 14,
              fontWeight: 'bold',
            },
          },
          labelLine: { show: false },
          data: pieData,
        },
      ],
    };
  }, [data]);

  return (
    <CardWrapper title="Reconciliations by Number of Rejections" loading={loading} error={error}>
      <div className="flex flex-col">
        {data.length > 0 ? (
          <>
            <ReactECharts option={chartOption} style={{ height: 250 }} notMerge />
            <div className="flex justify-center mt-2">
              <KPITile
                label="Total Rejections"
                value={formatNumber(totalRejections)}
                className="bg-red-50 text-center"
              />
            </div>
          </>
        ) : (
          <div className="text-center text-gray-500 py-8">No rejections found</div>
        )}
      </div>
    </CardWrapper>
  );
};

export default RejectionsDonutCard;
