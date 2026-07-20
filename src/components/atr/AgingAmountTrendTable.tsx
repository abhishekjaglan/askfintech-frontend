/**
 * Account Reconciliation Trend Analysis - shared table markup.
 * Renders the period x aging-bucket x amount-threshold trended table. Used by both
 * the live Key Callouts view (AgingAmountTrendCard, data fetched from the API) and the
 * Snapshots page (AgingAmountTrendSnapshotCard, data read from a stored snapshot payload)
 * so both stay pixel-identical and share the exact same column/cell logic.
 */

import React, { forwardRef } from 'react';
import {
  formatNumber,
  formatPeriod,
  formatPeriodFull,
  calculateBaselinePctChange,
  buildAgingAmountTrendColumns,
  getAgingAmountTrendCell,
  ATR_COLORS,
  TREND_ANALYSIS_BASELINE_PERIOD,
  type AgingTrendBucket,
} from './atrUtils';
import type { AgingAmountTrendRow } from '../../services/atrAnalyticsApi';

// Same aging-severity palette used by AgingRegionSummaryCard's bar charts, so the
// small severity dots on each row read as part of one coordinated color language.
const BUCKET_ACCENT: Record<AgingTrendBucket, string> = {
  '180+': ATR_COLORS.aging5,
  '91-180': ATR_COLORS.aging4,
  '61-90': ATR_COLORS.aging3,
  '31-60': ATR_COLORS.aging2,
  '0-30': ATR_COLORS.aging1,
};

interface TrendRowDef {
  label: string;
  bucket: AgingTrendBucket | null; // null = "Total" (sum of all buckets)
}

const TREND_ROWS: TrendRowDef[] = [
  { label: 'Total', bucket: null },
  { label: 'Items >180+', bucket: '180+' },
  { label: 'Items > 90 days', bucket: '91-180' },
  { label: 'Items > 60 days', bucket: '61-90' },
  { label: 'Items > 30 days', bucket: '31-60' },
  { label: 'Items <30 days', bucket: '0-30' },
];

// Small colored badge for the "% Decline Dec 2024" columns - arrow + color follows
// the same green(good)/red(bad) convention as KeyCalloutsCard's ChangeIndicator.
// A decline (negative %) is good (fewer outstanding items), an increase is bad.
const DeclineBadge: React.FC<{ pct: number | null }> = ({ pct }) => {
  if (pct === null) return <span className="text-gray-300">-</span>;
  const isDecline = pct < 0;
  const isFlat = pct === 0;
  const tone = isFlat
    ? 'bg-gray-100 text-gray-500'
    : isDecline
    ? 'bg-green-50 text-green-700'
    : 'bg-red-50 text-red-700';
  const arrow = isFlat ? '' : isDecline ? '▼' : '▲';
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${tone}`}>
      {arrow} {Math.abs(pct)}%
    </span>
  );
};

interface Props {
  rows: AgingAmountTrendRow[];
  currentPeriod: number | null;
}

const AgingAmountTrendTable = forwardRef<HTMLDivElement, Props>(({ rows, currentPeriod }, ref) => {
  const { periodColumns, cellMap } = buildAgingAmountTrendColumns(rows, currentPeriod);
  const getCell = (period: number, bucket: TrendRowDef['bucket']) => getAgingAmountTrendCell(cellMap, period, bucket);

  if (periodColumns.length === 0) {
    return <div className="flex items-center justify-center h-32 text-gray-400 text-sm">No data available</div>;
  }

  return (
    <div ref={ref}>
      <div className="flex items-center justify-between mb-2.5">
        <p className="text-[11px] text-gray-400">
          Aging reflects open reconciling items as of period end
        </p>
        {currentPeriod !== null && (
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-700">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-teal-500" />
            Current Period: {formatPeriodFull(currentPeriod)}
          </div>
        )}
      </div>
      <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm">
        <table className="w-full text-xs border-collapse table-fixed">
          <thead>
            <tr>
              <th
                rowSpan={2}
                className="text-left align-bottom py-2 px-2.5 font-semibold text-gray-500 uppercase tracking-wide text-[10px] w-[180px] bg-gray-50 border-b border-gray-200"
              >
                Outstanding Reconciling Items
              </th>
              {periodColumns.map((period) => {
                const isCurrent = period === currentPeriod;
                const isBaseline = period === TREND_ANALYSIS_BASELINE_PERIOD;
                return (
                  <th
                    key={`grp-${period}`}
                    colSpan={2}
                    className={`text-center py-2 px-2.5 font-semibold border-b border-l border-gray-200 ${
                      isCurrent ? 'bg-teal-600 text-white' : 'bg-gray-50 text-gray-600'
                    }`}
                  >
                    <div className="flex flex-col items-center leading-tight">
                      <span>{formatPeriod(period)}</span>
                      {isCurrent && (
                        <span className="text-[9px] font-medium normal-case text-teal-100">Current</span>
                      )}
                      {isBaseline && !isCurrent && (
                        <span className="text-[9px] font-medium normal-case text-gray-400">Baseline</span>
                      )}
                    </div>
                  </th>
                );
              })}
              <th
                colSpan={2}
                className="text-center py-2 px-2.5 font-semibold text-gray-600 bg-gray-100/80 border-b border-l-2 border-gray-300"
              >
                % Decline Dec 2024
              </th>
            </tr>
            <tr>
              {periodColumns.map((period) => {
                const isCurrent = period === currentPeriod;
                return (
                  <React.Fragment key={`sub-${period}`}>
                    <th
                      className={`text-center py-1 px-2.5 font-medium text-[10px] border-b border-l border-gray-200 ${
                        isCurrent ? 'bg-teal-600/90 text-teal-50' : 'bg-gray-50 text-gray-500'
                      }`}
                    >
                      &gt;$100K
                    </th>
                    <th
                      className={`text-center py-1 px-2.5 font-medium text-[10px] border-b border-gray-200 ${
                        isCurrent ? 'bg-teal-600/90 text-teal-50' : 'bg-gray-50 text-gray-500'
                      }`}
                    >
                      Total
                    </th>
                  </React.Fragment>
                );
              })}
              <th className="text-center py-1 px-2.5 font-medium text-[10px] text-gray-500 bg-gray-100/80 border-b border-l-2 border-gray-300">
                &gt;$100K
              </th>
              <th className="text-center py-1 px-2.5 font-medium text-[10px] text-gray-500 bg-gray-100/80 border-b border-gray-200">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {TREND_ROWS.map((row, idx) => {
              const isTotalRow = row.bucket === null;
              const currentVals = currentPeriod !== null ? getCell(currentPeriod, row.bucket) : { total: 0, over100k: 0 };
              const baselineVals = getCell(TREND_ANALYSIS_BASELINE_PERIOD, row.bucket);
              const pctDeclineOver100k = calculateBaselinePctChange(currentVals.over100k, baselineVals.over100k);
              const pctDeclineTotal = calculateBaselinePctChange(currentVals.total, baselineVals.total);

              return (
                <tr
                  key={row.label}
                  className={`transition-colors hover:bg-teal-50/30 ${
                    isTotalRow
                      ? 'bg-gray-50/80 font-semibold border-b-2 border-gray-200'
                      : `border-b border-gray-100 ${idx % 2 === 0 ? '' : 'bg-gray-50/40'}`
                  }`}
                >
                  <td className="py-1.5 px-2.5 text-gray-700">
                    <span className="flex items-center gap-1.5">
                      {row.bucket && (
                        <span
                          className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: BUCKET_ACCENT[row.bucket] }}
                        />
                      )}
                      {row.label}
                    </span>
                  </td>
                  {periodColumns.map((period) => {
                    const { total, over100k } = getCell(period, row.bucket);
                    const isCurrent = period === currentPeriod;
                    const highlight = isCurrent ? 'bg-teal-50/70' : '';
                    return (
                      <React.Fragment key={`${row.label}-${period}`}>
                        <td className={`text-center py-1.5 px-2.5 border-l border-gray-100 ${highlight}`}>
                          {formatNumber(over100k)}
                        </td>
                        <td className={`text-center py-1.5 px-2.5 ${highlight}`}>{formatNumber(total)}</td>
                      </React.Fragment>
                    );
                  })}
                  <td className="text-center py-1.5 px-2.5 border-l-2 border-gray-200 bg-gray-50/60">
                    <DeclineBadge pct={pctDeclineOver100k} />
                  </td>
                  <td className="text-center py-1.5 px-2.5 bg-gray-50/60">
                    <DeclineBadge pct={pctDeclineTotal} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[10px] text-gray-400">
        Dec 2024 shown as reported baseline.
      </p>
    </div>
  );
});

AgingAmountTrendTable.displayName = 'AgingAmountTrendTable';

export default AgingAmountTrendTable;
