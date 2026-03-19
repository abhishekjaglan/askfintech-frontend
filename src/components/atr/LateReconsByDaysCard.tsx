/**
 * Late Reconciliations by Days Card
 * Stacked bar chart showing late reconciliations by days-late bucket over time
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { formatNumber, formatPeriod } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchLateByDays } from '../../services/atrAnalyticsApi';
import type { ATRFilters, DaysLateBucketRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

// Days late bucket colors - gradient from lighter to darker reds
const DAYS_LATE_COLORS: Record<string, string> = {
  '1': '#FDEBD0',      // Very light orange
  '2': '#FAD7A0',      // Light orange
  '3': '#F8C471',      // Orange
  '4': '#F5B041',      // Dark orange
  '5-30': '#E74C3C',   // Red
  '30+': '#922B21',    // Dark red
  'Unknown': '#BDC3C7' // Gray
};

// Ensure bucket order
const BUCKET_ORDER = ['1', '2', '3', '4', '5-30', '30+', 'Unknown'];

const LateReconsByDaysCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<DaysLateBucketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchLateByDays(filters);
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

    // Get unique periods and buckets
    const periodsSet = new Set<number>();
    const bucketsSet = new Set<string>();
    data.forEach(d => {
      periodsSet.add(d.period_year_month);
      bucketsSet.add(d.days_late_bucket);
    });

    const periods = Array.from(periodsSet).sort((a, b) => a - b);
    // Sort buckets by predefined order
    const buckets = BUCKET_ORDER.filter(b => bucketsSet.has(b));

    // Build data map for quick lookup
    const dataMap = new Map<string, number>();
    data.forEach(d => {
      dataMap.set(`${d.period_year_month}-${d.days_late_bucket}`, d.count);
    });

    // Create series for each bucket (stacked bars)
    const series = buckets.map((bucket) => ({
      name: `${bucket} day${bucket === '1' ? '' : 's'} late`,
      type: 'bar',
      stack: 'total',
      data: periods.map(p => dataMap.get(`${p}-${bucket}`) || 0),
      itemStyle: { color: DAYS_LATE_COLORS[bucket] || '#BDC3C7' },
    }));

    return {
      tooltip: {
        trigger: 'axis',
        formatter: (params: EChartsTooltipParam[]) => {
          const period = params[0]?.axisValueLabel || '';
          let content = `<strong>${period}</strong><br/>`;
          let total = 0;
          params.forEach((p: EChartsTooltipParam) => {
            const val = p.value as number;
            total += val;
            content += `${p.marker} ${p.seriesName}: ${formatNumber(val)}<br/>`;
          });
          content += `<strong>Total: ${formatNumber(total)}</strong>`;
          return content;
        },
      },
      legend: { 
        data: buckets.map(b => `${b} day${b === '1' ? '' : 's'} late`), 
        bottom: 0,
        textStyle: { fontSize: 10 }
      },
      grid: { left: 60, right: 20, top: 20, bottom: 60 },
      xAxis: { 
        type: 'category', 
        data: periods.map(p => formatPeriod(String(p))), 
        axisLabel: { rotate: 45, fontSize: 10 } 
      },
      yAxis: {
        type: 'value',
        name: 'Count',
        axisLabel: { formatter: (v: number) => formatNumber(v) },
      },
      series,
    };
  }, [data]);

  return (
    <CardWrapper title="Count of Late Reconciliations by Days Late" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: 350 }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default LateReconsByDaysCard;
