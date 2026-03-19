/**
 * Historical Trend Card
 * Line chart showing historical KPIs over time
 */

import React, { useEffect, useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { CardWrapper } from './shared';
import { ATR_COLORS, formatNumber, formatPeriod } from './atrUtils';
import type { EChartsTooltipParam } from './echartsTypes';
import { fetchKPIsHistorical } from '../../services/atrAnalyticsApi';
import type { ATRFilters, HistoricalKPISummary } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const HistoricalTrendCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<HistoricalKPISummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchKPIsHistorical(filters);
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

    // Sort by period ascending
    const sorted = [...data].sort((a, b) => a.period.localeCompare(b.period));
    const periods = sorted.map((d) => formatPeriod(d.period));
    const closedCounts = sorted.map((d) => d.closed_count);
    const openCounts = sorted.map((d) => d.open_count);
    const pctClosed = sorted.map((d) => d.pct_closed);

    return {
      tooltip: {
        trigger: 'axis',
        formatter: (params: EChartsTooltipParam[]) => {
          const period = params[0]?.axisValueLabel || '';
          let content = `<strong>${period}</strong><br/>`;
          params.forEach((p: EChartsTooltipParam) => {
            const val = p.seriesName === '% Closed' 
              ? `${(p.value as number).toFixed(1)}%` 
              : formatNumber(p.value as number);
            content += `${p.marker} ${p.seriesName}: ${val}<br/>`;
          });
          return content;
        },
      },
      legend: { data: ['Closed', 'Open', '% Closed'], bottom: 0 },
      grid: { left: 60, right: 60, top: 20, bottom: 50 },
      xAxis: { type: 'category', data: periods, axisLabel: { rotate: 45 } },
      yAxis: [
        {
          type: 'value',
          name: 'Count',
          position: 'left',
          axisLabel: { formatter: (v: number) => formatNumber(v) },
        },
        {
          type: 'value',
          name: '% Closed',
          position: 'right',
          min: 0,
          max: 100,
          axisLabel: { formatter: '{value}%' },
        },
      ],
      series: [
        {
          name: 'Closed',
          type: 'bar',
          stack: 'counts',
          data: closedCounts,
          itemStyle: { color: ATR_COLORS.closed },
        },
        {
          name: 'Open',
          type: 'bar',
          stack: 'counts',
          data: openCounts,
          itemStyle: { color: ATR_COLORS.open },
        },
        {
          name: '% Closed',
          type: 'line',
          yAxisIndex: 1,
          data: pctClosed,
          itemStyle: { color: ATR_COLORS.primary },
          lineStyle: { width: 2 },
          symbol: 'circle',
          symbolSize: 6,
        },
      ],
    };
  }, [data]);

  return (
    <CardWrapper title="Historical Reconciliation Trend" loading={loading} error={error}>
      {data.length > 0 ? (
        <ReactECharts option={chartOption} style={{ height: 350 }} notMerge />
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default HistoricalTrendCard;
