/**
 * Key Callouts Card
 * Displays current period highlights vs prior period (dynamic comparison).
 * Shows: Count of Recons, Late Recons, Avg Days Late, Rec Items, Items 60+ Days
 */

import React, { useEffect, useState, useCallback } from 'react';
import { CardWrapper } from './shared';
import { formatNumber, formatPeriod, formatPeriodFull } from './atrUtils';
import {
  fetchKeyCallouts,
  fetchKeyCalloutsHistorical,
  fetchKPITargetProgress,
  fetchFilterOptions,
} from '../../services/atrAnalyticsApi';
import type {
  ATRFilters,
  KeyCalloutsData,
  KeyCalloutsHistoricalRow,
  KPITargetProgress,
} from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const KeyCalloutsCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<KeyCalloutsData | null>(null);
  const [historical, setHistorical] = useState<KeyCalloutsHistoricalRow[]>([]);
  const [targetProgress, setTargetProgress] = useState<KPITargetProgress[]>([]);
  const [availablePeriods, setAvailablePeriods] = useState<number[]>([]);
  const [selectedComparePeriod, setSelectedComparePeriod] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load available periods once
  useEffect(() => {
    fetchFilterOptions()
      .then((opts) => setAvailablePeriods(opts.periods.sort((a, b) => b - a)))
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [callouts, hist, progress] = await Promise.all([
        fetchKeyCallouts(filters, selectedComparePeriod),
        fetchKeyCalloutsHistorical(filters),
        fetchKPITargetProgress(filters, selectedComparePeriod),
      ]);
      setData(callouts);
      setHistorical(hist);
      setTargetProgress(progress);
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Failed to load key callouts');
    } finally {
      setLoading(false);
    }
  }, [filters, selectedComparePeriod]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const compLabel = data ? formatPeriod(data.comparison_period) : '';

  const ChangeIndicator: React.FC<{ pctChange: number | null; isInverse?: boolean }> = ({
    pctChange,
    isInverse = false,
  }) => {
    if (pctChange === null || pctChange === undefined)
      return <span className="text-gray-400">--</span>;
    const isUp = pctChange > 0;
    const isDown = pctChange < 0;
    const good = isInverse ? isDown : isUp;
    const bad = isInverse ? isUp : isDown;
    const color = bad ? 'text-red-600' : good ? 'text-green-600' : 'text-gray-500';
    const arrow = isUp ? '↑' : isDown ? '↓' : '';
    return (
      <span className={`text-xs font-medium ${color}`}>
        {arrow} {Math.abs(pctChange)}% vs {compLabel}
      </span>
    );
  };

  const KPICell: React.FC<{ metricName: string }> = ({ metricName }) => {
    const tp = targetProgress.find((t) => t.metric_name === metricName);
    if (!tp) return null;
    return (
      <span>
        {tp.progress_pct}% of KPI Target (Target{' '}
        {formatNumber(tp.target)} | Baseline {formatNumber(tp.baseline)} →
        Current {formatNumber(tp.current)} | Gap {formatNumber(tp.gap)} |
        Closed {formatNumber(tp.closed)})
      </span>
    );
  };

  const periodSelector = (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-500">Compare to:</label>
      <select
        className="text-xs border border-gray-300 rounded px-2 py-1 bg-white"
        value={selectedComparePeriod ?? ''}
        onChange={(e) => {
          const v = e.target.value;
          setSelectedComparePeriod(v ? Number(v) : undefined);
        }}
      >
        <option value="">Prior Period (Auto)</option>
        {availablePeriods.map((p) => (
          <option key={p} value={p}>
            {formatPeriodFull(p)}
          </option>
        ))}
      </select>
    </div>
  );

  const headerRight = (
    <div className="flex items-center gap-4">
      {periodSelector}
      {data && (
        <span className="text-xs text-gray-400">
          NCR ATLEOS | {formatPeriodFull(data.current_period)}
        </span>
      )}
    </div>
  );

  // Historical table row definitions to avoid repetition
  const tableRows = [
    { label: 'Count of Reconciliations', key: 'count_recons' as const, metric: 'Count of Reconciliations' },
    { label: 'Count of Late Reconciliations', key: 'count_late_recons' as const, metric: 'Count of Late Reconciliations' },
    { label: 'Average Days Late', key: 'avg_days_late' as const, metric: 'Average Days Late' },
    { label: 'Count of Reconciling Items', key: 'count_rec_items' as const, metric: 'Count of Reconciling Items' },
    { label: 'Reconciling Items Aged 60+ Days', key: 'items_aged_60_plus' as const, metric: 'Items Aged 60+ Days' },
  ] as const;

  return (
    <CardWrapper title="Key Callouts" loading={loading} error={error} headerRight={headerRight}>
      {data && (
        <div className="space-y-6">
          {/* Highlights Row */}
          <div className="bg-gradient-to-r from-teal-50 to-white rounded-lg p-4 border border-teal-100">
            <h4 className="text-sm font-semibold text-teal-800 mb-3">
              {formatPeriodFull(data.current_period)} Highlights
            </h4>
            <div className="grid grid-cols-5 gap-4">
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Count of Recons</div>
                <div className="text-2xl font-bold text-gray-900">{formatNumber(data.count_recons)}</div>
                <ChangeIndicator pctChange={data.count_recons_pct_change} />
              </div>
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Count of Late Recons</div>
                <div className="text-2xl font-bold text-gray-900">{formatNumber(data.count_late_recons)}</div>
                <ChangeIndicator pctChange={data.count_late_recons_pct_change} isInverse />
              </div>
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Average Days Late</div>
                <div className="text-2xl font-bold text-gray-900">{Number(data.avg_days_late).toFixed(2)}</div>
                <ChangeIndicator pctChange={data.avg_days_late_pct_change} isInverse />
              </div>
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Count of Rec Items</div>
                <div className="text-2xl font-bold text-gray-900">{formatNumber(data.count_rec_items)}</div>
                <ChangeIndicator pctChange={data.count_rec_items_pct_change} isInverse />
              </div>
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Items Aged 60+ Days</div>
                <div className="text-2xl font-bold text-gray-900">{formatNumber(data.items_aged_60_plus)}</div>
                <ChangeIndicator pctChange={data.items_aged_60_plus_pct_change} isInverse />
              </div>
            </div>
          </div>

          {/* Historical Table */}
          <div className="overflow-x-auto">
            <h4 className="text-sm font-semibold text-gray-700 mb-2">
              Key Callouts{' '}
              {historical.length > 0 &&
                `for ${formatPeriodFull(historical[0].period_year_month)} to ${formatPeriodFull(
                  historical[historical.length - 1].period_year_month
                )}`}
            </h4>
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 font-medium text-gray-600"></th>
                  {historical.map((row) => (
                    <th
                      key={row.period_year_month}
                      className="text-center py-2 px-3 font-medium text-gray-600"
                    >
                      {formatPeriod(row.period_year_month)}
                    </th>
                  ))}
                  <th className="text-left py-2 px-3 font-medium text-gray-600 min-w-[300px]">
                    KPI Target Progress
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, idx) => (
                  <tr
                    key={row.key}
                    className={`border-b border-gray-100 ${idx % 2 === 1 ? 'bg-gray-50' : ''}`}
                  >
                    <td className="py-2 px-3 font-medium text-gray-700">{row.label}</td>
                    {historical.map((h) => {
                      const val = h[row.key];
                      const display =
                        row.key === 'avg_days_late'
                          ? val !== null
                            ? Number(val).toFixed(1)
                            : '-'
                          : formatNumber(val as number);
                      return (
                        <td key={h.period_year_month} className="text-center py-2 px-3">
                          {display}
                        </td>
                      );
                    })}
                    <td className="py-2 px-3 text-xs text-gray-500">
                      <KPICell metricName={row.metric} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </CardWrapper>
  );
};

export default KeyCalloutsCard;
