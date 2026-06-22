/**
 * Key Callouts Card
 * Displays current period highlights vs prior period (dynamic comparison).
 * Shows: Count of Recons, Late Recons, Avg Days Late, Rec Items, Items 60+ Days
 */

import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { CardWrapper } from './shared';
import {
  formatNumber,
  formatPeriod,
  formatPeriodFull,
  KEY_CALLOUT_BASELINES,
  getKeyCalloutBaseline,
  calculateBaselinePctChange,
  buildKeyCalloutTableColumns,
} from './atrUtils';

import {
  fetchKeyCallouts,
  fetchKeyCalloutsHistorical,
  createKeyCalloutsSnapshot,
} from '../../services/atrAnalyticsApi';
import type {
  ATRFilters,
  KeyCalloutsData,
  KeyCalloutsHistoricalRow,
} from '../../services/atrAnalyticsApi';
import ExportPanel from './ExportPanel';
import type { ExportItem } from './ExportPanel';
import { exportToPDF, exportToPNG } from '../../utils/exportUtils';

interface Props {
  filters: ATRFilters;
  comparePeriod?: number;
  onComparePeriodChange?: (period: number) => void;
}

const KeyCalloutsCard: React.FC<Props> = ({ filters, comparePeriod: externalComparePeriod, onComparePeriodChange }) => {
  const [data, setData] = useState<KeyCalloutsData | null>(null);
  const [historical, setHistorical] = useState<KeyCalloutsHistoricalRow[]>([]);
  const selectedComparePeriod = externalComparePeriod;
  const setSelectedComparePeriod = onComparePeriodChange ?? (() => {});
  const effectiveComparePeriod = selectedComparePeriod ?? 202512;
  const selectedBaseline = useMemo(
    () => getKeyCalloutBaseline(effectiveComparePeriod),
    [effectiveComparePeriod]
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshotting, setSnapshotting] = useState(false);
  const [snapshotMessage, setSnapshotMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const cardContentRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [callouts, hist] = await Promise.all([
        fetchKeyCallouts(filters, effectiveComparePeriod),
        fetchKeyCalloutsHistorical(filters),
      ]);
      setData(callouts);
      setHistorical(hist);
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Failed to load key callouts');
    } finally {
      setLoading(false);
    }
  }, [filters, effectiveComparePeriod]);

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
      await createKeyCalloutsSnapshot(filters, snapshotFormDate, effectiveComparePeriod, snapshotFormTitle || undefined);
      setSnapshotMessage({ type: 'success', text: `Snapshot saved for ${snapshotFormDate}` });
      setTimeout(() => setSnapshotMessage(null), 3000);
      setSnapshotFormTitle('');
    } catch (err: unknown) {
      setSnapshotMessage({ type: 'error', text: (err as Error)?.message || 'Failed to create snapshot' });
      setTimeout(() => setSnapshotMessage(null), 5000);
    } finally {
      setSnapshotting(false);
    }
  }, [filters, effectiveComparePeriod, snapshotFormDate, snapshotFormTitle]);

  const compLabel = selectedBaseline.label;
  const resolvedData = useMemo(() => {
    if (!data) return null;
    const baseline = selectedBaseline.values;
    return {
      ...data,
      count_recons_pct_change: calculateBaselinePctChange(data.count_recons, baseline.count_recons),
      count_late_recons_pct_change: calculateBaselinePctChange(data.count_late_recons, baseline.count_late_recons),
      avg_days_late_pct_change: calculateBaselinePctChange(data.avg_days_late, baseline.avg_days_late),
      count_rec_items_pct_change: calculateBaselinePctChange(data.count_rec_items, baseline.count_rec_items),
      items_aged_60_plus_pct_change: calculateBaselinePctChange(data.items_aged_60_plus, baseline.items_aged_60_plus),
    };
  }, [data, selectedBaseline]);

  const prevPeriodLabel = useMemo(() => {
    if (!data || !historical.length) return '';
    const currentPeriod = data.current_period;
    const sortedPeriods = [...new Set(historical.map(h => h.period_year_month))].sort((a, b) => a - b);
    const idx = sortedPeriods.indexOf(currentPeriod);
    if (idx > 0) return formatPeriod(sortedPeriods[idx - 1]!);
    return '';
  }, [data, historical]);

  const prevPeriodPctChanges = useMemo(() => {
    if (!data || !historical.length) return null;
    const currentPeriod = data.current_period;
    const sortedPeriods = [...new Set(historical.map(h => h.period_year_month))].sort((a, b) => a - b);
    const idx = sortedPeriods.indexOf(currentPeriod);
    if (idx <= 0) return null;

    const prevPeriod = sortedPeriods[idx - 1]!;
    const prevRow = historical.find(h => h.period_year_month === prevPeriod);
    if (!prevRow) return null;

    return {
      count_recons: calculateBaselinePctChange(data.count_recons, prevRow.count_recons),
      count_late_recons: calculateBaselinePctChange(data.count_late_recons, prevRow.count_late_recons),
      avg_days_late: calculateBaselinePctChange(data.avg_days_late, prevRow.avg_days_late ?? 0),
      count_rec_items: calculateBaselinePctChange(data.count_rec_items, prevRow.count_rec_items),
      items_aged_60_plus: calculateBaselinePctChange(data.items_aged_60_plus, prevRow.items_aged_60_plus),
    };
  }, [data, historical]);

  const ChangeIndicator: React.FC<{ pctChange: number | null; isInverse?: boolean; label?: string }> = ({
    pctChange,
    isInverse = false,
    label,
  }) => {
    if (pctChange === null || pctChange === undefined)
      return <span className="text-gray-400">--</span>;
    const isUp = pctChange > 0;
    const isDown = pctChange < 0;
    const good = isInverse ? isDown : isUp;
    const bad = isInverse ? isUp : isDown;
    const color = bad ? 'text-red-600' : good ? 'text-green-600' : 'text-gray-500';
    const arrow = isUp ? '▲' : isDown ? '▼' : '';
    return (
      <span className={`text-sm font-bold ${color}`}>
        {arrow} {Math.abs(pctChange)}% {label ?? `vs ${compLabel}`}
      </span>
    );
  };

  const periodSelector = (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-500">Compare to:</label>
      <select
        className="text-xs border border-gray-300 rounded px-2 py-1 bg-white"
        value={effectiveComparePeriod}
        onChange={(e) => {
          setSelectedComparePeriod(Number(e.target.value));
        }}
      >
        {KEY_CALLOUT_BASELINES.map((baseline) => (
          <option key={baseline.period} value={baseline.period}>
            {baseline.label}
          </option>
        ))}
      </select>
    </div>
  );

  const handleExportPNG = useCallback(async () => {
    if (!cardContentRef.current) return;
    await exportToPNG(cardContentRef.current, `key_callouts_${effectiveComparePeriod}`);
  }, [effectiveComparePeriod]);

  const handleExportPDF = useCallback(async () => {
    if (!cardContentRef.current) return;
    await exportToPDF(cardContentRef.current, `key_callouts_${effectiveComparePeriod}`, {
      title: `Key Callouts - ${selectedBaseline.label}`,
      orientation: 'landscape',
    });
  }, [effectiveComparePeriod, selectedBaseline.label]);

  const exportItems: ExportItem[] = useMemo(() => [
    { id: 'full', label: 'Full Visual', exportPNG: handleExportPNG, exportPDF: handleExportPDF },
  ], [handleExportPNG, handleExportPDF]);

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
      <ExportPanel disabled={!resolvedData} items={exportItems} />
      <button
        onClick={() => { setSnapshotFormDate(new Date().toISOString().slice(0, 10)); setShowSnapshotModal(true); }}
        disabled={snapshotting || !resolvedData}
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
      {resolvedData && (
        <span className="text-xs text-gray-400">
          NCR ATLEOS | {formatPeriodFull(resolvedData.current_period)}
        </span>
      )}
    </div>
  );

  // Historical table row definitions to avoid repetition
  const tableRows = [
    { label: 'Count of Reconciliations', key: 'count_recons' as const },
    { label: 'Count of Late Reconciliations', key: 'count_late_recons' as const },
    { label: 'Average Days Late', key: 'avg_days_late' as const },
    { label: 'Count of Reconciling Items', key: 'count_rec_items' as const },
    { label: 'Reconciling Items Aged 60+ Days', key: 'items_aged_60_plus' as const },
  ] as const;
  const filteredHistorical = useMemo(
    () => historical.filter((h) => h.period_year_month >= 202512),
    [historical]
  );
  const tableColumns = useMemo(() => buildKeyCalloutTableColumns(filteredHistorical), [filteredHistorical]);
  const historicalByPeriod = useMemo(
    () => new Map(filteredHistorical.map((entry) => [entry.period_year_month, entry])),
    [filteredHistorical]
  );

  return (
    <CardWrapper title="Key Callouts" loading={loading} error={error} headerRight={headerRight}>
      {resolvedData && (
        <div className="space-y-6" ref={cardContentRef}>
          {/* KPI Highlight Cards — MJE-style with accent borders, hover effects */}
          <div className="space-y-4">
            {/* Section: vs Baseline */}
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-2 px-1">
                Current Period vs {compLabel} (Baseline)
              </div>
              <div className="flex flex-wrap gap-3">
                {[
                  { label: 'Count of Recons', value: formatNumber(resolvedData.count_recons), pctChange: resolvedData.count_recons_pct_change, isInverse: true, accent: '#006D5B' },
                  { label: 'Late Reconciliations', value: formatNumber(resolvedData.count_late_recons), pctChange: resolvedData.count_late_recons_pct_change, isInverse: true, accent: '#DC143C' },
                  { label: 'Average Days Late', value: Number(resolvedData.avg_days_late).toFixed(2), pctChange: resolvedData.avg_days_late_pct_change, isInverse: true, accent: '#F59E0B' },
                  { label: 'Count of Rec Items', value: formatNumber(resolvedData.count_rec_items), pctChange: resolvedData.count_rec_items_pct_change, isInverse: true, accent: '#6366F1' },
                  { label: 'Items Aged 60+ Days', value: formatNumber(resolvedData.items_aged_60_plus), pctChange: resolvedData.items_aged_60_plus_pct_change, isInverse: true, accent: '#E11D48' },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="group flex-1 min-w-[155px] relative overflow-hidden rounded-2xl border border-gray-200 bg-white px-5 py-4 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg cursor-default"
                    style={{ borderTopWidth: 3, borderTopColor: kpi.accent }}
                  >
                    <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full opacity-[0.06]" style={{ background: kpi.accent }} />
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">{kpi.label}</div>
                    <div className="text-2xl font-semibold text-gray-900 leading-tight tracking-tight">{kpi.value}</div>
                    <div className="mt-1.5">
                      <ChangeIndicator pctChange={kpi.pctChange} isInverse={kpi.isInverse} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section: vs Previous Period */}
            {prevPeriodPctChanges && (
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-2 px-1">
                  Current Period vs {prevPeriodLabel} (Previous Period)
                </div>
                <div className="flex flex-wrap gap-3">
                  {[
                    { label: 'Count of Recons', pctChange: prevPeriodPctChanges.count_recons, isInverse: true, accent: '#006D5B' },
                    { label: 'Late Reconciliations', pctChange: prevPeriodPctChanges.count_late_recons, isInverse: true, accent: '#DC143C' },
                    { label: 'Average Days Late', pctChange: prevPeriodPctChanges.avg_days_late, isInverse: true, accent: '#F59E0B' },
                    { label: 'Count of Rec Items', pctChange: prevPeriodPctChanges.count_rec_items, isInverse: true, accent: '#6366F1' },
                    { label: 'Items Aged 60+ Days', pctChange: prevPeriodPctChanges.items_aged_60_plus, isInverse: true, accent: '#E11D48' },
                  ].map((kpi) => (
                    <div
                      key={`prev-${kpi.label}`}
                      className="group flex-1 min-w-[155px] relative overflow-hidden rounded-2xl border border-gray-100 bg-gray-50/50 px-5 py-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-default"
                      style={{ borderTopWidth: 3, borderTopColor: kpi.accent, opacity: 0.95 }}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">{kpi.label}</div>
                      <div className="mt-1">
                        <ChangeIndicator pctChange={kpi.pctChange} isInverse={kpi.isInverse} label={`vs ${prevPeriodLabel}`} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Historical Table with Baselines next to corresponding periods */}
          <div className="overflow-x-auto">
            <h4 className="text-sm font-semibold text-gray-700 mb-2">
              Key Callouts{' '}
              {filteredHistorical.length > 0 &&
                `for ${formatPeriodFull(filteredHistorical[0].period_year_month)} to ${formatPeriodFull(
                  filteredHistorical[filteredHistorical.length - 1].period_year_month
                )}`}
            </h4>
            <table className="w-full text-xs border-collapse table-fixed">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-1 px-1.5 font-medium text-gray-600 w-[200px]"></th>
                  {tableColumns.map((column) => (
                    <th
                      key={column.key}
                      className={`text-center py-1 px-1.5 font-medium ${
                        column.kind === 'baseline' ? 'text-gray-900 bg-gray-50/50' : 'text-gray-600'
                      }`}
                    >
                      {column.kind === 'baseline'
                        ? column.baseline.shortLabel
                        : formatPeriod(column.period)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, idx) => (
                  <tr
                    key={row.key}
                    className={`border-b border-gray-100 ${idx % 2 === 1 ? 'bg-gray-50' : ''}`}
                  >
                    <td className="py-1 px-1.5 font-medium text-gray-700">{row.label}</td>
                    {tableColumns.map((column) => {
                      if (column.kind === 'period') {
                        const historicalEntry = historicalByPeriod.get(column.period);
                        const periodValue = historicalEntry?.[row.key];
                        const display =
                          row.key === 'avg_days_late'
                            ? periodValue !== null && periodValue !== undefined
                              ? Number(periodValue).toFixed(1)
                              : '-'
                            : formatNumber(typeof periodValue === 'number' ? periodValue : null);
                        return (
                          <td key={`${row.key}-${column.key}`} className="text-center py-1 px-1.5">
                            {display}
                          </td>
                        );
                      }

                      const baselineValue = column.baseline.values[row.key];
                      const baselineDisplay =
                        row.key === 'avg_days_late'
                          ? Number(baselineValue).toFixed(1)
                          : formatNumber(baselineValue);
                      return (
                        <td
                          key={`${row.key}-${column.key}`}
                          className="text-center py-1 px-1.5 font-semibold text-gray-900 bg-gray-50/30"
                        >
                          {baselineDisplay}
                        </td>
                      );
                    })}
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
