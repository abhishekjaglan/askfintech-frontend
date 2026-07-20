/**
 * Snapshots View Page
 * Displays historical Key Callouts snapshots.
 * Users can select a snapshot date and view the stored KPI data.
 */

import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import AgingAmountTrendTable from './AgingAmountTrendTable';
import {
  listKeyCalloutsSnapshots,
  fetchKeyCalloutsSnapshot,
  fetchSnapshotSchedule,
} from '../../services/atrAnalyticsApi';
import type {
  KeyCalloutsSnapshotSummary,
  KeyCalloutsSnapshotRecord,
  KeyCalloutsData,
  KeyCalloutsHistoricalRow,
  ItemsByRegionAmountRow,
  AgingRegionSummaryRow,
  AgingAmountTrendRow,
} from '../../services/atrAnalyticsApi';
import ReactECharts from 'echarts-for-react';
import ExportPanel from './ExportPanel';
import type { ExportItem } from './ExportPanel';
import { exportToPDF, exportToPNG } from '../../utils/exportUtils';

type SnapshotTypeFilter = 'all' | 'manual' | 'automatic';
const DEFAULT_SNAPSHOT_TIMEZONE = 'America/New_York';

const SnapshotsView: React.FC = () => {
  const navigate = useNavigate();
  const [snapshots, setSnapshots] = useState<KeyCalloutsSnapshotSummary[]>([]);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<number | null>(null);
  const [snapshotData, setSnapshotData] = useState<KeyCalloutsSnapshotRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSnapshot, setLoadingSnapshot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshotTypeFilter, setSnapshotTypeFilter] = useState<SnapshotTypeFilter>('automatic');
  const [searchTerm, setSearchTerm] = useState('');
  const [nextSnapshotDate, setNextSnapshotDate] = useState<string | null>(null);
  const [nextSnapshotBusinessDate, setNextSnapshotBusinessDate] = useState<string | null>(null);
  const [nextSnapshotTimezone, setNextSnapshotTimezone] = useState<string>(DEFAULT_SNAPSHOT_TIMEZONE);
  const [isHistoryCollapsed, setIsHistoryCollapsed] = useState(true);

  const snapshotTypeCounts = useMemo(() => {
    const manual = snapshots.filter((s) => (s.snapshot_type ?? 'manual') === 'manual').length;
    const automatic = snapshots.filter((s) => (s.snapshot_type ?? 'manual') === 'automatic').length;
    return {
      all: snapshots.length,
      manual,
      automatic,
    };
  }, [snapshots]);

  const filteredSnapshots = useMemo(() => {
    const typeFiltered = snapshotTypeFilter === 'all'
      ? snapshots
      : snapshots.filter((s) => (s.snapshot_type ?? 'manual') === snapshotTypeFilter);

    const normalizedSearch = searchTerm.trim().toLowerCase();
    if (!normalizedSearch) return typeFiltered;

    return typeFiltered.filter((s) => {
      const haystack = [
        s.snapshot_date,
        s.title ?? '',
        formatPeriod(s.current_period),
        formatPeriod(s.comparison_period),
        s.snapshot_type,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [searchTerm, snapshots, snapshotTypeFilter]);

  // Load available snapshots on mount
  useEffect(() => {
    setLoading(true);
    listKeyCalloutsSnapshots()
      .then((list) => {
        setSnapshots(list);
        if (list.length > 0) {
          setSelectedSnapshotId(list[0].snapshot_id);
        }
      })
      .catch((err) => setError(err?.message || 'Failed to load snapshots'))
      .finally(() => setLoading(false));

    // Fetch next automatic snapshot date
    fetchSnapshotSchedule()
      .then((info) => {
        if (info.next_run_at) {
          setNextSnapshotDate(info.next_run_at);
        }
        if (info.business_date) {
          setNextSnapshotBusinessDate(info.business_date);
        }
        setNextSnapshotTimezone(info.timezone || DEFAULT_SNAPSHOT_TIMEZONE);
      })
      .catch(() => { /* non-critical */ });
  }, []);

  const nextSnapshotLabel = useMemo(() => {
    // Prefer business_date (the BD16 run day) for display; fall back to next_run_at
    const displayDateStr = nextSnapshotBusinessDate || nextSnapshotDate;
    if (!displayDateStr) return null;
    // business_date is YYYY-MM-DD (no time), next_run_at is ISO with time
    const isDateOnly = displayDateStr.length === 10;
    const snapshotDate = isDateOnly
      ? new Date(displayDateStr + 'T23:59:00') // interpret as end-of-day for display
      : new Date(displayDateStr);
    try {
      return new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: isDateOnly ? nextSnapshotTimezone : nextSnapshotTimezone,
      }).format(snapshotDate);
    } catch {
      return snapshotDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }, [nextSnapshotDate, nextSnapshotBusinessDate, nextSnapshotTimezone]);

  // Keep selection valid for the active type filter
  useEffect(() => {
    if (filteredSnapshots.length === 0) {
      setSelectedSnapshotId(null);
      setSnapshotData(null);
      return;
    }

    const stillVisible = selectedSnapshotId !== null
      ? filteredSnapshots.some((s) => s.snapshot_id === selectedSnapshotId)
      : false;

    if (!stillVisible) {
      setSelectedSnapshotId(filteredSnapshots[0].snapshot_id);
    }
  }, [filteredSnapshots, selectedSnapshotId]);

  // Load snapshot data when selection changes
  useEffect(() => {
    if (!selectedSnapshotId) return;
    setLoadingSnapshot(true);
    fetchKeyCalloutsSnapshot(selectedSnapshotId)
      .then((data) => setSnapshotData(data))
      .catch((err) => setError(err?.message || 'Failed to load snapshot'))
      .finally(() => setLoadingSnapshot(false));
  }, [selectedSnapshotId]);

  const payload = snapshotData?.payload;
  const keyCallouts = payload?.keyCallouts;

  return (
    <div className="min-h-screen bg-gray-100 overflow-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-700 shadow sticky top-0 z-50">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/reconciliation/atr')}
                className="text-white/70 hover:text-white p-2 rounded-md hover:bg-white/10 transition-colors"
                title="Back to ARCS Post Close KPIs"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <div>
                <h1 className="text-lg font-bold text-white">
                  Key Callouts Snapshots
                </h1>
                <p className="text-xs text-white/60">
                  View historical snapshots of Key Callouts data
                </p>
              </div>
            </div>
            <Link
              to="/reconciliation/atr"
              className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Live View
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* Next automatic snapshot banner */}
        {nextSnapshotDate && (
          <div className="mb-6 flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200">
            <svg className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-[11px] text-emerald-800">
              Next automatic snapshot:{' '}
              <span className="font-semibold">
                {nextSnapshotLabel}
              </span>
              {' '}(BD-16 12:01 AM {nextSnapshotTimezone.replace('America/', '').replace('_', ' ')})
            </span>
          </div>
        )}

        {/* Snapshot Selector */}
        <div className="mb-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <button
            type="button"
            aria-expanded={!isHistoryCollapsed}
            aria-controls="historical-snapshots-panel"
            onClick={() => setIsHistoryCollapsed((prev) => !prev)}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-gradient-to-r from-slate-50/80 to-white hover:bg-slate-50 transition-colors ${
              isHistoryCollapsed ? '' : 'border-b border-gray-200'
            }`}
          >
            <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-xs font-semibold text-gray-700">Historical Snapshots</span>
            <span className="text-[11px] text-gray-500">({snapshotTypeCounts.all})</span>
            <span className="text-[10px] text-gray-500 border border-gray-200 rounded-full px-2 py-0.5 bg-white">
              {isHistoryCollapsed ? 'Show' : 'Hide'}
            </span>
            <svg
              className={`w-3.5 h-3.5 text-gray-500 transition-transform duration-200 ${isHistoryCollapsed ? '' : 'rotate-180'}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {!isHistoryCollapsed && (
            <div id="historical-snapshots-panel">
              <div className="px-3 py-2 border-b border-gray-100 bg-white">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative w-full sm:max-w-sm">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      placeholder="Search snapshots..."
                      className="w-full rounded-md border border-gray-200 pl-7 pr-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-transparent"
                    />
                    <svg className="w-3 h-3 text-gray-400 absolute left-2.5 top-[7px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35m1.6-5.4a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <div className="inline-flex rounded-md bg-white border border-gray-200 p-0.5 text-[11px] sm:flex-shrink-0">
                    <button
                      onClick={() => setSnapshotTypeFilter('all')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        snapshotTypeFilter === 'all'
                          ? 'bg-indigo-600 text-white'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      All ({snapshotTypeCounts.all})
                    </button>
                    <button
                      onClick={() => setSnapshotTypeFilter('automatic')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        snapshotTypeFilter === 'automatic'
                          ? 'bg-emerald-600 text-white'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      Automatic ({snapshotTypeCounts.automatic})
                    </button>
                    <button
                      onClick={() => setSnapshotTypeFilter('manual')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        snapshotTypeFilter === 'manual'
                          ? 'bg-slate-700 text-white'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      Manual ({snapshotTypeCounts.manual})
                    </button>
                  </div>
                </div>
              </div>

              {filteredSnapshots.length > 0 ? (
                <div className="max-h-52 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500">Date</th>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500">Title</th>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500">Periods</th>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500">Type</th>
                        <th className="text-left py-1.5 px-3 font-medium text-gray-500">Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSnapshots.map((s) => {
                        const snapshotType = s.snapshot_type ?? 'manual';
                        const isSelected = selectedSnapshotId === s.snapshot_id;
                        return (
                          <tr
                            key={s.snapshot_id}
                            onClick={() => setSelectedSnapshotId(s.snapshot_id)}
                            className={`cursor-pointer border-b border-gray-50 transition-colors ${
                              isSelected
                                ? 'bg-teal-50 font-medium'
                                : 'hover:bg-gray-50'
                            }`}
                          >
                            <td className="py-1.5 px-3 text-gray-900 font-medium whitespace-nowrap">
                              {isSelected && <span className="inline-block w-1.5 h-1.5 rounded-full bg-teal-500 mr-1.5" />}
                              {s.snapshot_date}
                            </td>
                            <td className="py-1.5 px-3 text-gray-700 truncate max-w-[140px]">{s.title || '—'}</td>
                            <td className="py-1.5 px-3 text-gray-500 whitespace-nowrap">
                              {formatPeriod(s.current_period)} vs {formatPeriod(s.comparison_period)}
                            </td>
                            <td className="py-1.5 px-3">
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                  snapshotType === 'automatic'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-indigo-50 text-indigo-700'
                                }`}
                              >
                                {snapshotType === 'manual' ? 'Manual' : 'Scheduled'}
                              </span>
                            </td>
                            <td className="py-1.5 px-3 text-gray-400 whitespace-nowrap">
                              {new Date(s.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="px-4 py-4 text-xs text-gray-500">
                  No {snapshotTypeFilter === 'all' ? '' : snapshotTypeFilter + ' '}snapshots found.
                </div>
              )}
            </div>
          )}
        </div>

        {loading && (
          <div className="text-center py-12 text-gray-500">Loading snapshots...</div>
        )}

        {error && (
          <div className="text-center py-12 text-red-500">{error}</div>
        )}

        {!loading && snapshots.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500 mb-4">No snapshots have been taken yet.</p>
            <Link
              to="/reconciliation/atr"
              className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md text-white bg-teal-600 hover:bg-teal-700 transition-colors"
            >
              Go to Live View to Create Snapshot
            </Link>
          </div>
        )}

        {loadingSnapshot && (
          <div className="text-center py-12 text-gray-500">Loading snapshot data...</div>
        )}

        {/* Snapshot Content */}
        {!loadingSnapshot && payload && keyCallouts && (
          <div className="space-y-6">
            {/* Key Callouts Card */}
            <KeyCalloutsSnapshotCard
              data={keyCallouts}
              historical={payload.historical}
            />

            {/* Rec Items by Region & Amount */}
            <RecItemsByRegionAmountSnapshotCard
              data={payload.itemsByRegionAmount}
              currentPeriod={keyCallouts.current_period}
            />

            {/* Aging Region Summary */}
            <AgingRegionSummarySnapshotCard
              data={payload.agingRegionSummary}
              currentPeriod={keyCallouts.current_period}
            />

            {/* Account Reconciliation Trend Analysis */}
            <AgingAmountTrendSnapshotCard
              data={payload.agingAmountTrend ?? []}
              currentPeriod={keyCallouts.current_period}
            />
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// Sub-components for rendering snapshot data
// =============================================================================

interface KeyCalloutsSnapshotCardProps {
  data: KeyCalloutsData;
  historical: KeyCalloutsHistoricalRow[];
}

const KeyCalloutsSnapshotCard: React.FC<KeyCalloutsSnapshotCardProps> = ({
  data,
  historical,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const defaultBaselinePeriod = useMemo(() => {
    const snapshotHasConfiguredBaseline = KEY_CALLOUT_BASELINES.some(
      (baseline) => baseline.period === data.comparison_period
    );
    if (snapshotHasConfiguredBaseline) {
      return data.comparison_period;
    }
    const decBaseline = KEY_CALLOUT_BASELINES.find((baseline) => baseline.period === 202512);
    return decBaseline?.period ?? KEY_CALLOUT_BASELINES[0]?.period ?? data.comparison_period;
  }, [data.comparison_period]);
  const [selectedComparePeriod, setSelectedComparePeriod] = useState<number>(defaultBaselinePeriod);

  useEffect(() => {
    setSelectedComparePeriod(defaultBaselinePeriod);
  }, [defaultBaselinePeriod]);

  const selectedBaseline = useMemo(
    () => getKeyCalloutBaseline(selectedComparePeriod),
    [selectedComparePeriod]
  );
  const compLabel = selectedBaseline.label;

  const resolvedData = useMemo(() => ({
    ...data,
    count_recons_pct_change: calculateBaselinePctChange(data.count_recons, selectedBaseline.values.count_recons),
    count_late_recons_pct_change: calculateBaselinePctChange(data.count_late_recons, selectedBaseline.values.count_late_recons),
    avg_days_late_pct_change: calculateBaselinePctChange(data.avg_days_late, selectedBaseline.values.avg_days_late),
    count_rec_items_pct_change: calculateBaselinePctChange(data.count_rec_items, selectedBaseline.values.count_rec_items),
    items_aged_60_plus_pct_change: calculateBaselinePctChange(data.items_aged_60_plus, selectedBaseline.values.items_aged_60_plus),
  }), [data, selectedBaseline]);

  const prevPeriodLabel = useMemo(() => {
    if (!historical.length) return '';
    const currentPeriod = data.current_period;
    const sortedPeriods = [...new Set(historical.map(h => h.period_year_month))].sort((a, b) => a - b);
    const idx = sortedPeriods.indexOf(currentPeriod);
    if (idx > 0) return formatPeriod(sortedPeriods[idx - 1]!);
    return '';
  }, [data, historical]);

  const prevPeriodPctChanges = useMemo(() => {
    if (!historical.length) return null;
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

  const handleExportPNG = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPNG(contentRef.current, `snapshot_key_callouts_${data.current_period}`);
  }, [data.current_period]);

  const handleExportPDF = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPDF(contentRef.current, `snapshot_key_callouts_${data.current_period}`, {
      title: `Key Callouts Snapshot - ${formatPeriodFull(data.current_period)}`,
      orientation: 'landscape',
    });
  }, [data.current_period]);
  const exportItems: ExportItem[] = useMemo(() => [
    { id: 'full', label: 'Full Visual', exportPNG: handleExportPNG, exportPDF: handleExportPDF },
  ], [handleExportPNG, handleExportPDF]);

  const tableRows = [
    { label: 'Count of Reconciliations', key: 'count_recons' as const },
    { label: 'Count of Late Reconciliations', key: 'count_late_recons' as const },
    { label: 'Average Days Late', key: 'avg_days_late' as const },
    { label: 'Count of Reconciling Items', key: 'count_rec_items' as const },
    { label: 'Reconciling Items Aged 60+ Days', key: 'items_aged_60_plus' as const },
  ] as const;
  const tableColumns = useMemo(() => buildKeyCalloutTableColumns(
    historical.filter((h) => h.period_year_month >= 202512)
  ), [historical]);
  const historicalByPeriod = useMemo(
    () => new Map(historical.map((entry) => [entry.period_year_month, entry])),
    [historical]
  );

  return (
    <CardWrapper
      title="Key Callouts (Snapshot)"
      loading={false}
      error={null}
      headerRight={
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-500">Compare to:</label>
            <select
              className="text-xs border border-gray-300 rounded px-2 py-1 bg-white"
              value={selectedComparePeriod}
              onChange={(event) => setSelectedComparePeriod(Number(event.target.value))}
            >
              {KEY_CALLOUT_BASELINES.map((baseline) => (
                <option key={baseline.period} value={baseline.period}>
                  {baseline.label}
                </option>
              ))}
            </select>
          </div>
          <ExportPanel items={exportItems} />
        </div>
      }
    >
      <div className="space-y-6" ref={contentRef}>
          {/* KPI Highlight Cards */}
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
                    className="group flex-1 min-w-[170px] relative overflow-hidden rounded-2xl border border-gray-200 bg-white px-6 py-5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg cursor-default"
                    style={{ borderTopWidth: 3, borderTopColor: kpi.accent }}
                  >
                    <div className="absolute -top-6 -right-6 w-16 h-16 rounded-full opacity-[0.06]" style={{ background: kpi.accent }} />
                    <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">{kpi.label}</div>
                    <div className="text-[2.1rem] font-semibold text-gray-900 leading-tight tracking-tight">{kpi.value}</div>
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
                      className="group flex-1 min-w-[170px] relative overflow-hidden rounded-2xl border border-gray-100 bg-gray-50/50 px-5 py-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-default"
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

        {/* Historical Snapshot Table with Baselines next to corresponding periods */}
        <div className="overflow-x-auto">
          <h4 className="text-sm font-semibold text-gray-700 mb-2">
            Key Callouts{' '}
            {historical.length > 0 &&
              (() => {
                const filtered = historical.filter((h) => h.period_year_month >= 202512);
                if (!filtered.length) return '';
                return `for ${formatPeriodFull(filtered[0].period_year_month)} to ${formatPeriodFull(filtered[filtered.length - 1].period_year_month)}`;
              })()}
          </h4>
          <table className="w-full text-sm border-collapse table-fixed">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-1.5 px-2 font-medium text-gray-600 w-[220px]"></th>
                {tableColumns.map((column) => (
                  <th
                    key={column.key}
                    className={`text-center py-1.5 px-2 font-medium ${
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
                  <td className="py-1.5 px-2 font-medium text-gray-700">{row.label}</td>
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
                        <td key={`${row.key}-${column.key}`} className="text-center py-1.5 px-2">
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
                        className="text-center py-1.5 px-2 font-semibold text-gray-900 bg-gray-50/30"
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
    </CardWrapper>
  );
};

// =============================================================================
// Rec Items by Region & Amount Snapshot Card
// =============================================================================

const THRESHOLD_ORDER = ['$<10K', '$10K-100K', '$>100K'];

const REGION_ORDER = ['NAMER', 'EUROPE', 'APAC', 'MEA', 'CLA', 'GLOBAL', 'CATM'];

function sortRegions(regions: string[]): string[] {
  return [...regions].sort((a, b) => {
    const ai = REGION_ORDER.indexOf(a);
    const bi = REGION_ORDER.indexOf(b);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });
}

function buildRegionRows(regions: string[]): string[][] {
  if (regions.length <= 4) return [regions];
  return [regions.slice(0, 4), regions.slice(4)];
}

function getRowGridClass(columns: number): string {
  if (columns <= 1) return 'grid-cols-1';
  if (columns === 2) return 'grid-cols-2 lg:grid-cols-2';
  if (columns === 3) return 'grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-2 lg:grid-cols-4';
}

interface RecItemsByRegionAmountSnapshotCardProps {
  data: ItemsByRegionAmountRow[];
  currentPeriod: number;
  compPeriod?: number;
}

const RecItemsByRegionAmountSnapshotCard: React.FC<RecItemsByRegionAmountSnapshotCardProps> = ({
  data,
  currentPeriod,
  compPeriod: externalCompPeriod,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Derive available periods from data and default to previous period
  const dataPeriods = useMemo(() =>
    [...new Set(data.map((d) => d.period_year_month))].sort((a, b) => b - a),
    [data]
  );
  const defaultComp = useMemo(() => {
    const others = dataPeriods.filter((p) => p !== currentPeriod);
    return others.length > 0 ? others[0] : currentPeriod;
  }, [dataPeriods, currentPeriod]);

  const [selectedComp, setSelectedComp] = useState<number | undefined>(externalCompPeriod);
  const effectiveComp = selectedComp ?? defaultComp;

  useEffect(() => {
    setSelectedComp(externalCompPeriod);
  }, [externalCompPeriod, currentPeriod]);

  const { regions, regionTotals, compTotals, buildRegionChart } = useMemo(() => {
    const allRegions = sortRegions([...new Set(data.map((r) => r.region))]);

    // Region totals for the current period
    const totals: Record<string, number> = {};
    data
      .filter((d) => d.period_year_month === currentPeriod)
      .forEach((d) => {
        totals[d.region] = (totals[d.region] || 0) + d.item_count;
      });

    // Region totals for comparison period (for MoM delta)
    const comparisonTotals: Record<string, number> = {};
    data
      .filter((d) => d.period_year_month === effectiveComp)
      .forEach((d) => {
        comparisonTotals[d.region] = (comparisonTotals[d.region] || 0) + d.item_count;
      });

    const buildChart = (regionName: string) => {
      const regionData = data.filter((d) => d.region === regionName);

      const compValues = THRESHOLD_ORDER.map((threshold) => {
        const row = regionData.find(
          (d) => d.value_threshold === threshold && d.period_year_month === effectiveComp
        );
        return row?.item_count || 0;
      });

      const curValues = THRESHOLD_ORDER.map((threshold) => {
        const row = regionData.find(
          (d) => d.value_threshold === threshold && d.period_year_month === currentPeriod
        );
        return row?.item_count || 0;
      });

      return {
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: {
          data: [formatPeriod(effectiveComp), formatPeriod(currentPeriod)],
          bottom: 0,
          textStyle: { fontSize: 11 },
          itemWidth: 12,
          itemHeight: 14,
        },
        grid: { left: 50, right: 8, top: 25, bottom: 50 },
        xAxis: { type: 'category', data: THRESHOLD_ORDER.map((t) => t.replace('$', 'USD ')), axisLabel: { fontSize: 12 } },
        yAxis: {
          type: 'value',
          name: 'Count of Recon Items',
          nameLocation: 'middle',
          nameRotate: 90,
          nameGap: 38,
          nameTextStyle: { fontSize: 11, color: '#666' },
          axisLabel: { fontSize: 11 },
        },
        series: [
          {
            name: formatPeriod(effectiveComp),
            type: 'bar',
            data: compValues,
            itemStyle: { color: '#C0C0C0' },
            barWidth: '25%',
            barGap: '30%',
            barCategoryGap: '40%',
            label: { show: true, position: 'top', fontSize: 14, fontWeight: 'bold', color: '#555' },
          },
          {
            name: formatPeriod(currentPeriod),
            type: 'bar',
            data: curValues,
            itemStyle: { color: '#1a7a6d' },
            barWidth: '25%',
            barGap: '30%',
            barCategoryGap: '40%',
            label: { show: true, position: 'top', fontSize: 14, fontWeight: 'bold', color: '#222' },
          },
        ],
      };
    };

    return { regions: allRegions, regionTotals: totals, compTotals: comparisonTotals, buildRegionChart: buildChart };
  }, [data, currentPeriod, effectiveComp]);

  const regionRows = useMemo(() => buildRegionRows(regions), [regions]);

  const handleExportFullPNG = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPNG(contentRef.current, `snapshot_reconciling_items_by_region_${currentPeriod}`);
  }, [currentPeriod]);

  const handleExportFullPDF = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPDF(contentRef.current, `snapshot_reconciling_items_by_region_${currentPeriod}`, {
      title: `Reconciling Items by Region Snapshot - ${formatPeriod(currentPeriod)}`,
      orientation: 'landscape',
    });
  }, [currentPeriod]);

  const handleExportRowPNG = useCallback(async (rowIndex: number) => {
    const row = rowRefs.current[rowIndex];
    if (!row) return;
    await exportToPNG(row, `snapshot_reconciling_items_by_region_line_${rowIndex + 1}_${currentPeriod}`);
  }, [currentPeriod]);

  const handleExportRowPDF = useCallback(async (rowIndex: number) => {
    const row = rowRefs.current[rowIndex];
    if (!row) return;
    await exportToPDF(row, `snapshot_reconciling_items_by_region_line_${rowIndex + 1}_${currentPeriod}`, {
      title: `Reconciling Items by Region Snapshot - Line ${rowIndex + 1}`,
      orientation: 'landscape',
    });
  }, [currentPeriod]);

  const exportItems: ExportItem[] = useMemo(() => {
    const items: ExportItem[] = [
      { id: 'full', label: 'Full Visual', exportPNG: handleExportFullPNG, exportPDF: handleExportFullPDF },
    ];

    regionRows.forEach((_, rowIndex) => {
      const rowLabels = regionRows.length === 2
        ? ['Top Row', 'Bottom Row']
        : ['Top Row', 'Middle Row', 'Bottom Row'];
      const label = rowLabels[rowIndex] ?? `Row ${rowIndex + 1}`;
      items.push({
        id: `row-${rowIndex}`,
        label,
        exportPNG: () => handleExportRowPNG(rowIndex),
        exportPDF: () => handleExportRowPDF(rowIndex),
      });
    });
    return items;
  }, [handleExportFullPDF, handleExportFullPNG, handleExportRowPDF, handleExportRowPNG, regionRows]);

  // Period dropdown options (exclude current)
  const periodOptions = useMemo(() =>
    dataPeriods.filter((p) => p !== currentPeriod),
    [dataPeriods, currentPeriod]
  );

  return (
    <CardWrapper
      title="Count of Reconciling Items by Region and Amount (Snapshot)"
      loading={false}
      error={null}
      headerRight={
        <div className="flex items-center gap-3">
          {periodOptions.length > 1 && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500">Compare to:</label>
              <select
                className="text-xs border border-gray-300 rounded px-2 py-1 bg-white"
                value={selectedComp ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedComp(val ? Number(val) : undefined);
                }}
              >
                <option value="">Previous Period</option>
                {periodOptions.map((p) => (
                  <option key={p} value={p}>{formatPeriod(p)}</option>
                ))}
              </select>
            </div>
          )}
          <ExportPanel disabled={!regions.length} items={exportItems} />
        </div>
      }
    >
      <div className="space-y-5" ref={contentRef}>
        {regionRows.map((rowRegions, rowIndex) => (
          <div
            key={`snapshot-rec-row-${rowIndex + 1}`}
            ref={(el) => {
              rowRefs.current[rowIndex] = el;
            }}
            className={`grid ${getRowGridClass(rowRegions.length)} gap-4`}
          >
            {rowRegions.map((region) => {
            const curTotal = regionTotals[region] || 0;
            const compTotal = compTotals[region] || 0;
            const momDelta = curTotal - compTotal;
            const isPositive = momDelta > 0;
            const isNegative = momDelta < 0;
            const isNeutral = momDelta === 0;

            return (
              <div key={region} className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm">
                <div className="flex gap-2 mb-2">
                  <div className={`flex-1 text-center border rounded-md py-2.5 ${
                    isPositive ? 'bg-gradient-to-r from-red-50 to-white border-red-200' :
                    isNegative ? 'bg-gradient-to-r from-green-50 to-white border-green-200' :
                    'bg-gradient-to-r from-gray-50 to-white border-gray-200'
                  }`}>
                    <div className="text-[11px] text-gray-500 uppercase tracking-wide">MoM Change</div>
                    <div className="flex items-center justify-center gap-1">
                      <span className={`text-xl ${
                        isPositive ? 'text-red-500' :
                        isNegative ? 'text-green-500' :
                        'text-gray-400'
                      }`}>
                        {isPositive ? '▲' : isNegative ? '▼' : '—'}
                      </span>
                      <span className={`text-xl font-bold ${
                        isPositive ? 'text-red-600' :
                        isNegative ? 'text-green-600' :
                        'text-gray-600'
                      }`}>
                        {isNeutral ? '0' : isPositive ? `+${formatNumber(momDelta)}` : formatNumber(momDelta)}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 text-center bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-2.5">
                    <div className="text-[11px] text-teal-700 uppercase tracking-wide">Total</div>
                    <div className="text-xl font-bold text-gray-900">
                      {formatNumber(curTotal)}
                    </div>
                  </div>
                </div>

                <h5 className="text-center text-base font-semibold text-gray-700 mb-1">{region}</h5>
                {data.filter((d) => d.region === region).length > 0 ? (
                  <ReactECharts option={buildRegionChart(region)} style={{ height: 300 }} notMerge />
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-gray-400 text-sm">
                    No data
                  </div>
                )}
              </div>
            );
            })}
          </div>
        ))}
      </div>
    </CardWrapper>
  );
};

// =============================================================================
// Aging Region Summary Snapshot Card
// =============================================================================

const AGING_BUCKET_ORDER = ['0-30', '31-60', '61-90', '91-180', '180+'];

interface AgingRegionSummarySnapshotCardProps {
  data: AgingRegionSummaryRow[];
  currentPeriod: number;
  compPeriod?: number;
}

const AgingRegionSummarySnapshotCard: React.FC<AgingRegionSummarySnapshotCardProps> = ({
  data,
  currentPeriod,
  compPeriod: externalCompPeriod,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const regions = useMemo(() => sortRegions([...new Set(data.map((r) => r.region))]), [data]);

  // Derive available periods from data and default to previous period
  const dataPeriods = useMemo(() =>
    [...new Set(data.map((d) => d.period_year_month))].sort((a, b) => b - a),
    [data]
  );
  const defaultComp = useMemo(() => {
    const others = dataPeriods.filter((p) => p !== currentPeriod);
    return others.length > 0 ? others[0] : currentPeriod;
  }, [dataPeriods, currentPeriod]);

  const [selectedComp, setSelectedComp] = useState<number | undefined>(externalCompPeriod);
  const effectiveComp = selectedComp ?? defaultComp;

  useEffect(() => {
    setSelectedComp(externalCompPeriod);
  }, [externalCompPeriod, currentPeriod]);

  const { pctAged60Plus, items60Plus, momPctChange } = useMemo(() => {
    const pctMap: Record<string, number | null> = {};
    const countMap: Record<string, number | null> = {};
    const momMap: Record<string, number | null> = {};
    for (const region of regions) {
      const row = data.find((r) => r.region === region && r.period_year_month === currentPeriod);
      pctMap[region] = row?.pct_aged_60_plus ?? null;
      const aged60Rows = data.filter(
        (r) => r.region === region && r.period_year_month === currentPeriod &&
          ['61-90', '91-180', '180+'].includes(r.aging_bucket)
      );
      countMap[region] = aged60Rows.reduce((sum, r) => sum + (r.item_count || 0), 0);

      // Recompute MoM from raw pct_aged_60_plus: current - comparison (matches live dashboard)
      const curPct = row?.pct_aged_60_plus != null ? Number(row.pct_aged_60_plus) : null;
      const prevRow = data.find((r) => r.region === region && r.period_year_month === effectiveComp);
      const prevPct = prevRow?.pct_aged_60_plus != null ? Number(prevRow.pct_aged_60_plus) : null;
      if (curPct !== null && prevPct !== null) {
        momMap[region] = Math.round((curPct - prevPct) * 100) / 100;
      } else {
        momMap[region] = null;
      }
    }
    return { pctAged60Plus: pctMap, items60Plus: countMap, momPctChange: momMap };
  }, [data, regions, currentPeriod, effectiveComp]);

  const getChartOption = (region: string) => {
    const regionData = data.filter((r) => r.region === region);
    const bucketLabels = ['0-30', '31-60', '61-90', '91-180', '180+'];

    const getValues = (period: number) => {
      const vals = AGING_BUCKET_ORDER.map((bucket) => {
        const row = regionData.find((r) => r.aging_bucket === bucket && r.period_year_month === period);
        return row?.item_count || 0;
      });
      return vals;
    };

    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: {
        data: [formatPeriod(effectiveComp), formatPeriod(currentPeriod)],
        bottom: 0,
        textStyle: { fontSize: 12 },
        itemWidth: 14,
        itemHeight: 14,
      },
      grid: { left: 50, right: 8, top: 25, bottom: 50 },
      xAxis: { type: 'category', data: bucketLabels, axisLabel: { fontSize: 12 } },
      yAxis: {
        type: 'value',
        name: 'Count of Recon Items',
        nameLocation: 'middle',
        nameRotate: 90,
        nameGap: 38,
        nameTextStyle: { fontSize: 11, color: '#666' },
        axisLabel: { fontSize: 11 },
      },
      series: [
        {
          name: formatPeriod(effectiveComp),
          type: 'bar',
          data: getValues(effectiveComp),
          itemStyle: { color: '#C0C0C0' },
          barWidth: '25%',
          barGap: '30%',
          barCategoryGap: '40%',
          label: { show: true, position: 'top', fontSize: 14, fontWeight: 'bold', color: '#555' },
        },
        {
          name: formatPeriod(currentPeriod),
          type: 'bar',
          data: getValues(currentPeriod),
          itemStyle: { color: '#1a7a6d' },
          barWidth: '25%',
          barGap: '30%',
          barCategoryGap: '40%',
          label: { show: true, position: 'top', fontSize: 14, fontWeight: 'bold', color: '#222' },
        },
      ],
    };
  };

  const regionRows = useMemo(() => buildRegionRows(regions), [regions]);

  const handleExportFullPNG = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPNG(contentRef.current, `snapshot_aging_items_summary_${currentPeriod}`);
  }, [currentPeriod]);

  const handleExportFullPDF = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPDF(contentRef.current, `snapshot_aging_items_summary_${currentPeriod}`, {
      title: `Aging Items Summary Snapshot - ${formatPeriod(currentPeriod)}`,
      orientation: 'landscape',
    });
  }, [currentPeriod]);

  const handleExportRowPNG = useCallback(async (rowIndex: number) => {
    const row = rowRefs.current[rowIndex];
    if (!row) return;
    await exportToPNG(row, `snapshot_aging_items_summary_line_${rowIndex + 1}_${currentPeriod}`);
  }, [currentPeriod]);

  const handleExportRowPDF = useCallback(async (rowIndex: number) => {
    const row = rowRefs.current[rowIndex];
    if (!row) return;
    await exportToPDF(row, `snapshot_aging_items_summary_line_${rowIndex + 1}_${currentPeriod}`, {
      title: `Aging Items Summary Snapshot - Line ${rowIndex + 1}`,
      orientation: 'landscape',
    });
  }, [currentPeriod]);

  const exportItems: ExportItem[] = useMemo(() => {
    const items: ExportItem[] = [
      { id: 'full', label: 'Full Visual', exportPNG: handleExportFullPNG, exportPDF: handleExportFullPDF },
    ];
    const rowLabels = regionRows.length === 2
      ? ['Top Row', 'Bottom Row']
      : ['Top Row', 'Middle Row', 'Bottom Row'];
    regionRows.forEach((_, rowIndex) => {
      const label = rowLabels[rowIndex] ?? `Row ${rowIndex + 1}`;
      items.push({
        id: `row-${rowIndex}`,
        label,
        exportPNG: () => handleExportRowPNG(rowIndex),
        exportPDF: () => handleExportRowPDF(rowIndex),
      });
    });
    return items;
  }, [handleExportFullPDF, handleExportFullPNG, handleExportRowPDF, handleExportRowPNG, regionRows]);

  // Period dropdown options (exclude current)
  const periodOptions = useMemo(() =>
    dataPeriods.filter((p) => p !== currentPeriod),
    [dataPeriods, currentPeriod]
  );

  return (
    <CardWrapper
      title="Aging Summary by Region (Snapshot)"
      loading={false}
      error={null}
      headerRight={
        <div className="flex items-center gap-3">
          {periodOptions.length > 1 && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500">Compare to:</label>
              <select
                className="text-xs border border-gray-300 rounded px-2 py-1 bg-white"
                value={selectedComp ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedComp(val ? Number(val) : undefined);
                }}
              >
                <option value="">Previous Period</option>
                {periodOptions.map((p) => (
                  <option key={p} value={p}>{formatPeriod(p)}</option>
                ))}
              </select>
            </div>
          )}
          <ExportPanel disabled={!regions.length} items={exportItems} />
        </div>
      }
    >
      <div className="space-y-5" ref={contentRef}>
        {regionRows.map((rowRegions, rowIndex) => (
          <div
            key={`snapshot-aging-row-${rowIndex + 1}`}
            ref={(el) => {
              rowRefs.current[rowIndex] = el;
            }}
            className={`grid ${getRowGridClass(rowRegions.length)} gap-4`}
          >
            {rowRegions.map((region) => {
             const pct = pctAged60Plus[region];
             const count60 = items60Plus[region];
             const pctNum = pct !== null && pct !== undefined ? Number(pct) : null;
             const momPct = momPctChange[region];
             const momIsPositive = momPct !== null && momPct > 0;
             const momIsNegative = momPct !== null && momPct < 0;

            return (
              <div key={region} className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm">
                {/* 60+ metric boxes + MoM at top of each region */}
                <div className="flex gap-2 mb-2">
                  <div className="flex-1 bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-1.5 px-2 text-center">
                    <div className="text-[10px] text-teal-700 uppercase leading-tight font-semibold">Items 60+ Days</div>
                    <div className="text-xl font-bold text-gray-900">
                      {count60 !== null ? formatNumber(count60) : '--'}
                    </div>
                  </div>
                  <div className="flex-1 bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-1.5 px-2 text-center">
                    <div className="text-[10px] text-teal-700 uppercase leading-tight font-semibold">% of Total</div>
                    <div className="text-xl font-bold text-gray-900">
                      {pctNum !== null && !isNaN(pctNum) ? `${pctNum.toFixed(1)}%` : '--'}
                    </div>
                  </div>
                  <div className={`flex-1 text-center border rounded-md py-1.5 px-2 ${
                    momIsPositive ? 'bg-gradient-to-r from-red-50 to-white border-red-200' :
                    momIsNegative ? 'bg-gradient-to-r from-green-50 to-white border-green-200' :
                    'bg-gradient-to-r from-gray-50 to-white border-gray-200'
                  }`}>
                    <div className="text-[10px] text-gray-500 uppercase leading-tight font-semibold">MoM Change</div>
                    <div className="flex items-center justify-center gap-0.5">
                      <span className={`text-base ${
                        momIsPositive ? 'text-red-500' :
                        momIsNegative ? 'text-green-500' :
                        'text-gray-400'
                      }`}>
                        {momIsPositive ? '▲' : momIsNegative ? '▼' : '—'}
                      </span>
                      <span className={`text-base font-bold ${
                        momIsPositive ? 'text-red-600' :
                        momIsNegative ? 'text-green-600' :
                        'text-gray-600'
                      }`}>
                        {momPct !== null ? `${momPct > 0 ? '+' : ''}${momPct.toFixed(1)}%` : '--'}
                      </span>
                    </div>
                  </div>
                </div>
                {/* Region name */}
                <h5 className="text-center text-base font-semibold text-gray-700 mb-1">{region}</h5>
                {data.filter((d) => d.region === region).length > 0 ? (
                  <ReactECharts option={getChartOption(region)} style={{ height: 300 }} notMerge />
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-gray-400 text-sm">
                    No data
                  </div>
                )}
              </div>
            );
            })}
          </div>
        ))}
      </div>
    </CardWrapper>
  );
};

// =============================================================================
// Account Reconciliation Trend Analysis Snapshot Card
// =============================================================================

interface AgingAmountTrendSnapshotCardProps {
  data: AgingAmountTrendRow[];
  currentPeriod: number;
}

const AgingAmountTrendSnapshotCard: React.FC<AgingAmountTrendSnapshotCardProps> = ({ data, currentPeriod }) => {
  const contentRef = useRef<HTMLDivElement>(null);

  const handleExportPNG = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPNG(contentRef.current, `snapshot_account_reconciliation_trend_analysis_${currentPeriod}`);
  }, [currentPeriod]);

  const handleExportPDF = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPDF(contentRef.current, `snapshot_account_reconciliation_trend_analysis_${currentPeriod}`, {
      title: `Account Reconciliation Trend Analysis Snapshot - ${formatPeriodFull(currentPeriod)}`,
      orientation: 'landscape',
    });
  }, [currentPeriod]);

  const exportItems: ExportItem[] = useMemo(
    () => [{ id: 'full', label: 'Full Visual', exportPNG: handleExportPNG, exportPDF: handleExportPDF }],
    [handleExportPNG, handleExportPDF]
  );

  return (
    <CardWrapper
      title="Account Reconciliation Trend Analysis (Snapshot)"
      loading={false}
      error={null}
      headerRight={<ExportPanel disabled={!data.length} items={exportItems} />}
    >
      <AgingAmountTrendTable ref={contentRef} rows={data} currentPeriod={currentPeriod} />
    </CardWrapper>
  );
};

export default SnapshotsView;
