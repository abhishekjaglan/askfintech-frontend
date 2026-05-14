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
  createKeyCalloutsSnapshot,
} from '../../services/atrAnalyticsApi';
import type {
  ATRFilters,
  KeyCalloutsData,
  KeyCalloutsHistoricalRow,
  KPITargetProgress,
} from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
  comparePeriod?: number;
  onComparePeriodChange?: (period: number | undefined) => void;
}

const KeyCalloutsCard: React.FC<Props> = ({ filters, comparePeriod: externalComparePeriod, onComparePeriodChange }) => {
  const [data, setData] = useState<KeyCalloutsData | null>(null);
  const [historical, setHistorical] = useState<KeyCalloutsHistoricalRow[]>([]);
  const [targetProgress, setTargetProgress] = useState<KPITargetProgress[]>([]);
  const [availablePeriods, setAvailablePeriods] = useState<number[]>([]);
  const selectedComparePeriod = externalComparePeriod;
  const setSelectedComparePeriod = onComparePeriodChange ?? (() => {});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshotting, setSnapshotting] = useState(false);
  const [snapshotMessage, setSnapshotMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  // Snapshot modal state
  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [snapshotFormDate, setSnapshotFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [snapshotFormTitle, setSnapshotFormTitle] = useState('');

  const handleTakeSnapshot = useCallback(async () => {
    if (!snapshotFormDate || !/^\d{4}-\d{2}-\d{2}$/.test(snapshotFormDate)) {
      setSnapshotMessage({ type: 'error', text: 'Invalid date format. Use YYYY-MM-DD.' });
      setTimeout(() => setSnapshotMessage(null), 3000);
      return;
    }

    setSnapshotting(true);
    setSnapshotMessage(null);
    setShowSnapshotModal(false);
    try {
      await createKeyCalloutsSnapshot(filters, snapshotFormDate, selectedComparePeriod, snapshotFormTitle || undefined);
      setSnapshotMessage({ type: 'success', text: `Snapshot saved for ${snapshotFormDate}` });
      setTimeout(() => setSnapshotMessage(null), 3000);
      setSnapshotFormTitle('');
    } catch (err: unknown) {
      setSnapshotMessage({ type: 'error', text: (err as Error)?.message || 'Failed to create snapshot' });
      setTimeout(() => setSnapshotMessage(null), 5000);
    } finally {
      setSnapshotting(false);
    }
  }, [filters, selectedComparePeriod, snapshotFormDate, snapshotFormTitle]);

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
      {snapshotMessage && (
        <span
          className={`text-xs px-2 py-1 rounded ${
            snapshotMessage.type === 'success'
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          {snapshotMessage.text}
        </span>
      )}
      <button
        onClick={() => { setSnapshotFormDate(new Date().toISOString().slice(0, 10)); setShowSnapshotModal(true); }}
        disabled={snapshotting || !data}
        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 disabled:opacity-50 disabled:cursor-not-allowed"
        title="Take snapshot of current Key Callouts data"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        {snapshotting ? 'Saving...' : 'Snapshot'}
      </button>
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

      {/* Snapshot Modal */}
      {showSnapshotModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowSnapshotModal(false)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md p-6 mx-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-lg bg-teal-50 flex items-center justify-center">
                <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-semibold text-gray-900">Create Snapshot</h3>
                <p className="text-xs text-gray-500">Save current Key Callouts data for future reference</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Snapshot Date</label>
                <input
                  type="date"
                  value={snapshotFormDate}
                  onChange={(e) => setSnapshotFormDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Title <span className="text-gray-400 font-normal">(optional)</span></label>
                <input
                  type="text"
                  value={snapshotFormTitle}
                  onChange={(e) => setSnapshotFormTitle(e.target.value)}
                  placeholder="e.g. Month-End Close, Q1 Review..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  maxLength={100}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setShowSnapshotModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleTakeSnapshot}
                disabled={!snapshotFormDate}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Save Snapshot
              </button>
            </div>
          </div>
        </div>
      )}
    </CardWrapper>
  );
};

export default KeyCalloutsCard;
