/**
 * Snapshots View Page
 * Displays historical Key Callouts snapshots.
 * Users can select a snapshot date and view the stored KPI data.
 */

import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CardWrapper } from './shared';
import { formatNumber, formatPeriod, formatPeriodFull } from './atrUtils';
import {
  listKeyCalloutsSnapshots,
  fetchKeyCalloutsSnapshot,
} from '../../services/atrAnalyticsApi';
import type {
  KeyCalloutsSnapshotSummary,
  KeyCalloutsSnapshotRecord,
  KeyCalloutsData,
  KeyCalloutsHistoricalRow,
  KPITargetProgress,
  ItemsByRegionAmountRow,
  AgingRegionSummaryRow,
} from '../../services/atrAnalyticsApi';
import ReactECharts from 'echarts-for-react';

type SnapshotTypeFilter = 'all' | 'manual' | 'automatic';

const SnapshotsView: React.FC = () => {
  const navigate = useNavigate();
  const [snapshots, setSnapshots] = useState<KeyCalloutsSnapshotSummary[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [snapshotData, setSnapshotData] = useState<KeyCalloutsSnapshotRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSnapshot, setLoadingSnapshot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshotTypeFilter, setSnapshotTypeFilter] = useState<SnapshotTypeFilter>('all');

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
    if (snapshotTypeFilter === 'all') {
      return snapshots;
    }
    return snapshots.filter((s) => (s.snapshot_type ?? 'manual') === snapshotTypeFilter);
  }, [snapshots, snapshotTypeFilter]);

  // Load available snapshots on mount
  useEffect(() => {
    setLoading(true);
    listKeyCalloutsSnapshots()
      .then((list) => {
        setSnapshots(list);
        if (list.length > 0) {
          setSelectedDate(list[0].snapshot_date);
        }
      })
      .catch((err) => setError(err?.message || 'Failed to load snapshots'))
      .finally(() => setLoading(false));
  }, []);

  // Keep selection valid for the active type filter
  useEffect(() => {
    if (filteredSnapshots.length === 0) {
      setSelectedDate(null);
      setSnapshotData(null);
      return;
    }

    const stillVisible = selectedDate
      ? filteredSnapshots.some((s) => s.snapshot_date === selectedDate)
      : false;

    if (!stillVisible) {
      setSelectedDate(filteredSnapshots[0].snapshot_date);
    }
  }, [filteredSnapshots, selectedDate]);

  // Load snapshot data when date changes
  useEffect(() => {
    if (!selectedDate) return;
    setLoadingSnapshot(true);
    fetchKeyCalloutsSnapshot(selectedDate)
      .then((data) => setSnapshotData(data))
      .catch((err) => setError(err?.message || 'Failed to load snapshot'))
      .finally(() => setLoadingSnapshot(false));
  }, [selectedDate]);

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
                title="Back to ARCS Dashboard"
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
              Live Dashboard
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* Snapshot Selector */}
        <div className="mb-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 bg-amber-50/60 border-b border-amber-100">
            <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-sm font-semibold text-amber-800">Historical Snapshots</span>

            <div className="ml-auto inline-flex rounded-lg bg-white border border-amber-200 p-0.5 text-xs">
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

          {filteredSnapshots.length > 0 ? (
            <div className="p-3 max-h-72 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                {filteredSnapshots.map((s) => {
                  const snapshotType = s.snapshot_type ?? 'manual';
                  return (
                    <button
                      key={s.snapshot_date}
                      onClick={() => setSelectedDate(s.snapshot_date)}
                      className={`text-left rounded-lg border px-3 py-2 transition-all ${
                        selectedDate === s.snapshot_date
                          ? 'border-teal-500 bg-teal-50 shadow-sm'
                          : 'border-gray-200 bg-white hover:border-teal-200 hover:bg-teal-50/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-gray-900">{s.snapshot_date}</span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                            snapshotType === 'automatic'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {snapshotType}
                        </span>
                      </div>

                      {s.title && <div className="mt-1 text-xs text-gray-700 truncate">{s.title}</div>}

                      <div className="mt-1 text-[11px] text-gray-500">
                        {formatPeriod(s.current_period)} vs {formatPeriod(s.comparison_period)}
                        <span className="mx-1">·</span>
                        {new Date(s.created_at).toLocaleDateString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="px-4 py-6 text-sm text-gray-500">
              No {snapshotTypeFilter === 'all' ? '' : snapshotTypeFilter + ' '}snapshots found.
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
              Go to Dashboard to Create Snapshot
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
              targetProgress={payload.targetProgress}
            />

            {/* Rec Items by Region & Amount */}
            <RecItemsByRegionAmountSnapshotCard
              data={payload.itemsByRegionAmount}
              currentPeriod={keyCallouts.current_period}
              compPeriod={keyCallouts.comparison_period}
            />

            {/* Aging Region Summary */}
            <AgingRegionSummarySnapshotCard
              data={payload.agingRegionSummary}
              currentPeriod={keyCallouts.current_period}
              compPeriod={keyCallouts.comparison_period}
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
  targetProgress: KPITargetProgress[];
}

const KeyCalloutsSnapshotCard: React.FC<KeyCalloutsSnapshotCardProps> = ({
  data,
  historical,
  targetProgress,
}) => {
  const compLabel = formatPeriod(data.comparison_period);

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
        {tp.progress_pct}% of KPI Target (Target {formatNumber(tp.target)} | Baseline{' '}
        {formatNumber(tp.baseline)} → Current {formatNumber(tp.current)} | Gap{' '}
        {formatNumber(tp.gap)} | Closed {formatNumber(tp.closed)})
      </span>
    );
  };

  const tableRows = [
    { label: 'Count of Reconciliations', key: 'count_recons' as const, metric: 'Count of Reconciliations' },
    { label: 'Count of Late Reconciliations', key: 'count_late_recons' as const, metric: 'Count of Late Reconciliations' },
    { label: 'Average Days Late', key: 'avg_days_late' as const, metric: 'Average Days Late' },
    { label: 'Count of Reconciling Items', key: 'count_rec_items' as const, metric: 'Count of Reconciling Items' },
    { label: 'Reconciling Items Aged 60+ Days', key: 'items_aged_60_plus' as const, metric: 'Items Aged 60+ Days' },
  ] as const;

  return (
    <CardWrapper title="Key Callouts (Snapshot)" loading={false} error={null}>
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
                  <th key={row.period_year_month} className="text-center py-2 px-3 font-medium text-gray-600">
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
                <tr key={row.key} className={`border-b border-gray-100 ${idx % 2 === 1 ? 'bg-gray-50' : ''}`}>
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

interface RecItemsByRegionAmountSnapshotCardProps {
  data: ItemsByRegionAmountRow[];
  currentPeriod: number;
  compPeriod: number;
}

const RecItemsByRegionAmountSnapshotCard: React.FC<RecItemsByRegionAmountSnapshotCardProps> = ({
  data,
  currentPeriod,
  compPeriod,
}) => {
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
      .filter((d) => d.period_year_month === compPeriod)
      .forEach((d) => {
        comparisonTotals[d.region] = (comparisonTotals[d.region] || 0) + d.item_count;
      });

    const buildChart = (regionName: string) => {
      const regionData = data.filter((d) => d.region === regionName);

      const compValues = THRESHOLD_ORDER.map((threshold) => {
        const row = regionData.find(
          (d) => d.value_threshold === threshold && d.period_year_month === compPeriod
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
          data: [formatPeriod(compPeriod), formatPeriod(currentPeriod)],
          bottom: 0,
          textStyle: { fontSize: 9 },
          itemWidth: 10,
          itemHeight: 10,
        },
        grid: { left: 60, right: 15, top: 15, bottom: 40 },
        xAxis: { type: 'category', data: THRESHOLD_ORDER, axisLabel: { fontSize: 9 } },
        yAxis: {
          type: 'value',
          name: 'Count of Recon Items',
          nameLocation: 'middle',
          nameRotate: 90,
          nameGap: 42,
          nameTextStyle: { fontSize: 9, color: '#666' },
          axisLabel: { fontSize: 9 },
        },
        series: [
          {
            name: formatPeriod(compPeriod),
            type: 'bar',
            data: compValues,
            itemStyle: { color: '#C0C0C0' },
            barWidth: '25%',
            barGap: '30%',
            barCategoryGap: '40%',
            label: { show: true, position: 'top', fontSize: 9, color: '#666' },
          },
          {
            name: formatPeriod(currentPeriod),
            type: 'bar',
            data: curValues,
            itemStyle: { color: '#1a7a6d' },
            barWidth: '25%',
            barGap: '30%',
            barCategoryGap: '40%',
            label: { show: true, position: 'top', fontSize: 9, color: '#333' },
          },
        ],
      };
    };

    return { regions: allRegions, regionTotals: totals, compTotals: comparisonTotals, buildRegionChart: buildChart };
  }, [data, currentPeriod, compPeriod]);

  const gridCols =
    regions.length <= 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : regions.length <= 6
      ? 'grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-2 lg:grid-cols-4';

  return (
    <CardWrapper
      title="Count of Reconciling Items by Region and Amount (Snapshot)"
      loading={false}
      error={null}
    >
      <div className="space-y-5">
        <div className={`grid ${gridCols} gap-5`}>
          {regions.map((region) => {
            const curTotal = regionTotals[region] || 0;
            const compTotal = compTotals[region] || 0;
            const momDelta = curTotal - compTotal;
            const isPositive = momDelta > 0;
            const isNegative = momDelta < 0;
            const isNeutral = momDelta === 0;

            return (
              <div key={region} className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm">
                <div className="flex gap-2 mb-2">
                  <div className={`flex-1 text-center border rounded-md py-2 ${
                    isPositive ? 'bg-gradient-to-r from-red-50 to-white border-red-200' :
                    isNegative ? 'bg-gradient-to-r from-green-50 to-white border-green-200' :
                    'bg-gradient-to-r from-gray-50 to-white border-gray-200'
                  }`}>
                    <div className="text-[10px] text-gray-500 uppercase tracking-wide">MoM Change</div>
                    <div className="flex items-center justify-center gap-1">
                      <span className={`text-lg ${
                        isPositive ? 'text-red-500' :
                        isNegative ? 'text-green-500' :
                        'text-gray-400'
                      }`}>
                        {isPositive ? '▲' : isNegative ? '▼' : '—'}
                      </span>
                      <span className={`text-lg font-bold ${
                        isPositive ? 'text-red-600' :
                        isNegative ? 'text-green-600' :
                        'text-gray-600'
                      }`}>
                        {isNeutral ? '0' : isPositive ? `+${formatNumber(momDelta)}` : formatNumber(momDelta)}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 text-center bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-2">
                    <div className="text-[10px] text-teal-700 uppercase tracking-wide">Total</div>
                    <div className="text-lg font-bold text-gray-900">
                      {formatNumber(curTotal)}
                    </div>
                  </div>
                </div>

                <h5 className="text-center text-sm font-semibold text-gray-700 mb-1">{region}</h5>
                {data.filter((d) => d.region === region).length > 0 ? (
                  <ReactECharts option={buildRegionChart(region)} style={{ height: 220 }} notMerge />
                ) : (
                  <div className="h-[220px] flex items-center justify-center text-gray-400 text-sm">
                    No data
                  </div>
                )}
              </div>
            );
          })}
        </div>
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
  compPeriod,
}) => {
  const regions = useMemo(() => sortRegions([...new Set(data.map((r) => r.region))]), [data]);

  const { pctAged60Plus, items60Plus } = useMemo(() => {
    const pctMap: Record<string, number | null> = {};
    const countMap: Record<string, number | null> = {};
    for (const region of regions) {
      const row = data.find((r) => r.region === region && r.period_year_month === currentPeriod);
      pctMap[region] = row?.pct_aged_60_plus ?? null;
      const aged60Rows = data.filter(
        (r) => r.region === region && r.period_year_month === currentPeriod &&
          ['61-90', '91-180', '180+'].includes(r.aging_bucket)
      );
      countMap[region] = aged60Rows.reduce((sum, r) => sum + (r.item_count || 0), 0);
    }
    return { pctAged60Plus: pctMap, items60Plus: countMap };
  }, [data, regions, currentPeriod]);

  const getChartOption = (region: string) => {
    const regionData = data.filter((r) => r.region === region);
    const bucketLabels = ['0-30', '31-60', '61-90', '91+'];

    const getValues = (period: number) => {
      const vals = AGING_BUCKET_ORDER.map((bucket) => {
        const row = regionData.find((r) => r.aging_bucket === bucket && r.period_year_month === period);
        return row?.item_count || 0;
      });
      return [vals[0], vals[1], vals[2], vals[3] + vals[4]];
    };

    const effectiveComp = compPeriod || currentPeriod;

    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: {
        data: [formatPeriod(effectiveComp), formatPeriod(currentPeriod)],
        bottom: 0,
        textStyle: { fontSize: 9 },
        itemWidth: 10,
        itemHeight: 10,
      },
      grid: { left: 60, right: 15, top: 15, bottom: 40 },
      xAxis: { type: 'category', data: bucketLabels, axisLabel: { fontSize: 9 } },
      yAxis: {
        type: 'value',
        name: 'Count of Recon Items',
        nameLocation: 'middle',
        nameRotate: 90,
        nameGap: 42,
        nameTextStyle: { fontSize: 9, color: '#666' },
        axisLabel: { fontSize: 9 },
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
          label: { show: true, position: 'top', fontSize: 9, color: '#666' },
        },
        {
          name: formatPeriod(currentPeriod),
          type: 'bar',
          data: getValues(currentPeriod),
          itemStyle: { color: '#1a7a6d' },
          barWidth: '25%',
          barGap: '30%',
          barCategoryGap: '40%',
          label: { show: true, position: 'top', fontSize: 9, color: '#333' },
        },
      ],
    };
  };

  const gridCols =
    regions.length <= 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : regions.length <= 6
      ? 'grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-2 lg:grid-cols-4';

  return (
    <CardWrapper
      title="Aging Summary by Region (Snapshot)"
      loading={false}
      error={null}
    >
      <div className="space-y-5">
        <div className={`grid ${gridCols} gap-5`}>
          {regions.map((region) => {
            const pct = pctAged60Plus[region];
            const count60 = items60Plus[region];
            const pctNum = pct !== null && pct !== undefined ? Number(pct) : null;

            return (
              <div key={region} className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm">
                <div className="flex gap-2 mb-2">
                  <div className="flex-1 bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-1.5 px-2 text-center">
                    <div className="text-[9px] text-teal-700 uppercase leading-tight">Items 60+ Days</div>
                    <div className="text-lg font-bold text-gray-900">
                      {count60 !== null ? formatNumber(count60) : '--'}
                    </div>
                  </div>
                  <div className="flex-1 bg-gradient-to-r from-teal-50 to-white border border-teal-100 rounded-md py-1.5 px-2 text-center">
                    <div className="text-[9px] text-teal-700 uppercase leading-tight">% of Total</div>
                    <div className="text-lg font-bold text-gray-900">
                      {pctNum !== null && !isNaN(pctNum) ? `${pctNum.toFixed(1)}%` : '--'}
                    </div>
                  </div>
                </div>
                <h5 className="text-center text-sm font-semibold text-gray-700 mb-1">{region}</h5>
                {data.filter((d) => d.region === region).length > 0 ? (
                  <ReactECharts option={getChartOption(region)} style={{ height: 220 }} notMerge />
                ) : (
                  <div className="h-[220px] flex items-center justify-center text-gray-400 text-sm">
                    No data
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </CardWrapper>
  );
};

export default SnapshotsView;
