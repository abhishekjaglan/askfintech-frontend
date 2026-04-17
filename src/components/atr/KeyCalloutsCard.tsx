/**
 * Key Callouts Card
 * Displays current period highlights vs December 2025 benchmark
 * Shows: Count of Recons, Late Recons, Avg Days Late, Rec Items, Items 60+ Days
 */

import React, { useEffect, useState } from 'react';
import { CardWrapper } from './shared';
import { formatNumber, formatPeriod } from './atrUtils';
import { fetchKeyCallouts, fetchKeyCalloutsHistorical, fetchKPITargetProgress } from '../../services/atrAnalyticsApi';
import type { ATRFilters, KeyCalloutsData, KeyCalloutsHistoricalRow, KPITargetProgress } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const KeyCalloutsCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<KeyCalloutsData | null>(null);
  const [historical, setHistorical] = useState<KeyCalloutsHistoricalRow[]>([]);
  const [targetProgress, setTargetProgress] = useState<KPITargetProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [callouts, hist, progress] = await Promise.all([
          fetchKeyCallouts(filters),
          fetchKeyCalloutsHistorical(filters),
          fetchKPITargetProgress(filters),
        ]);
        if (!cancelled) {
          setData(callouts);
          setHistorical(hist);
          setTargetProgress(progress);
        }
      } catch (err: unknown) {
        if (!cancelled) setError((err as Error)?.message || 'Failed to load key callouts');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadData();
    return () => { cancelled = true; };
  }, [filters]);

  const ChangeIndicator: React.FC<{ pctChange: number | null; isInverse?: boolean }> = ({ pctChange, isInverse = false }) => {
    if (pctChange === null || pctChange === undefined) return <span className="text-gray-400">--</span>;
    
    // For metrics where lower is better (late recons, avg days late, rec items, aged items), inverse the colors
    const isPositive = isInverse ? pctChange < 0 : pctChange > 0;
    const isNegative = isInverse ? pctChange > 0 : pctChange < 0;
    
    const color = isNegative ? 'text-green-600' : isPositive ? 'text-red-600' : 'text-gray-500';
    const arrow = pctChange > 0 ? '↑' : pctChange < 0 ? '↓' : '';
    
    return (
      <span className={`text-xs font-medium ${color}`}>
        {arrow} {Math.abs(pctChange)}% vs Dec 25
      </span>
    );
  };

  return (
    <CardWrapper
      title="Key Callouts"
      loading={loading}
      error={error}
      headerRight={<span className="text-xs text-gray-400">NCR ATLEOS | February 2026</span>}
    >
      {data && (
        <div className="space-y-6">
          {/* February 2026 Highlights Row */}
          <div className="bg-gradient-to-r from-teal-50 to-white rounded-lg p-4 border border-teal-100">
            <h4 className="text-sm font-semibold text-teal-800 mb-3">February 2026 Highlights</h4>
            <div className="grid grid-cols-5 gap-4">
              {/* Count of Recons */}
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Count of Recons</div>
                <div className="text-2xl font-bold text-gray-900">{formatNumber(data.count_recons)}</div>
                <ChangeIndicator pctChange={data.count_recons_pct_change} />
              </div>
              
              {/* Count of Late Recons */}
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Count of Late Recons</div>
                <div className="text-2xl font-bold text-gray-900">{formatNumber(data.count_late_recons)}</div>
                <ChangeIndicator pctChange={data.count_late_recons_pct_change} isInverse />
              </div>
              
              {/* Average Days Late */}
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Average Days Late</div>
                <div className="text-2xl font-bold text-gray-900">{data.avg_days_late.toFixed(2)}</div>
                <ChangeIndicator pctChange={data.avg_days_late_pct_change} isInverse />
              </div>
              
              {/* Count of Rec Items */}
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Count of Rec Items</div>
                <div className="text-2xl font-bold text-gray-900">{formatNumber(data.count_rec_items)}</div>
                <ChangeIndicator pctChange={data.count_rec_items_pct_change} isInverse />
              </div>
              
              {/* Items Aged 60+ Days */}
              <div className="text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wide">Items Aged 60+ Days</div>
                <div className="text-2xl font-bold text-gray-900">{formatNumber(data.items_aged_60_plus)}</div>
                <ChangeIndicator pctChange={data.items_aged_60_plus_pct_change} isInverse />
              </div>
            </div>
          </div>

          {/* Historical Table: Sep 2025 - Feb 2026 */}
          <div className="overflow-x-auto">
            <h4 className="text-sm font-semibold text-gray-700 mb-2">Key Callouts for September 2025 to February 2026</h4>
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 font-medium text-gray-600"></th>
                  {historical.map((row) => (
                    <th key={row.period_year_month} className="text-center py-2 px-3 font-medium text-gray-600">
                      {formatPeriod(row.period_year_month)}
                    </th>
                  ))}
                  <th className="text-left py-2 px-3 font-medium text-gray-600 min-w-[300px]">KPI Target Progress</th>
                </tr>
              </thead>
              <tbody>
                {/* Count of Reconciliations */}
                <tr className="border-b border-gray-100">
                  <td className="py-2 px-3 font-medium text-gray-700">Count of Reconciliations</td>
                  {historical.map((row) => (
                    <td key={row.period_year_month} className="text-center py-2 px-3">{formatNumber(row.count_recons)}</td>
                  ))}
                  <td className="py-2 px-3 text-xs text-gray-500">
                    {targetProgress.find((t) => t.metric_name === 'Count of Reconciliations') && (
                      <>
                        {targetProgress.find((t) => t.metric_name === 'Count of Reconciliations')!.progress_pct}% of KPI Target 
                        (Target {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciliations')!.target)} | 
                        Baseline {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciliations')!.baseline)} → 
                        Current {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciliations')!.current)} | 
                        Gap {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciliations')!.gap)} | 
                        Closed {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciliations')!.closed)})
                      </>
                    )}
                  </td>
                </tr>
                
                {/* Count of Late Reconciliations */}
                <tr className="border-b border-gray-100 bg-gray-50">
                  <td className="py-2 px-3 font-medium text-gray-700">Count of Late Reconciliations</td>
                  {historical.map((row) => (
                    <td key={row.period_year_month} className="text-center py-2 px-3">{formatNumber(row.count_late_recons)}</td>
                  ))}
                  <td className="py-2 px-3 text-xs text-gray-500">
                    {targetProgress.find((t) => t.metric_name === 'Count of Late Reconciliations') && (
                      <>
                        {targetProgress.find((t) => t.metric_name === 'Count of Late Reconciliations')!.progress_pct}% of KPI Target 
                        (Target {targetProgress.find((t) => t.metric_name === 'Count of Late Reconciliations')!.target} | 
                        Baseline {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Late Reconciliations')!.baseline)} → 
                        Current {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Late Reconciliations')!.current)} | 
                        Gap {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Late Reconciliations')!.gap)} | 
                        Closed {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Late Reconciliations')!.closed)})
                      </>
                    )}
                  </td>
                </tr>
                
                {/* Average Days Late */}
                <tr className="border-b border-gray-100">
                  <td className="py-2 px-3 font-medium text-gray-700">Average Days Late</td>
                  {historical.map((row) => (
                    <td key={row.period_year_month} className="text-center py-2 px-3">
                      {row.avg_days_late !== null ? row.avg_days_late.toFixed(0) : '-'}
                    </td>
                  ))}
                  <td className="py-2 px-3 text-xs text-gray-500">
                    {targetProgress.find((t) => t.metric_name === 'Average Days Late') && (
                      <>
                        {targetProgress.find((t) => t.metric_name === 'Average Days Late')!.progress_pct}% of KPI Target 
                        (Target {targetProgress.find((t) => t.metric_name === 'Average Days Late')!.target} | 
                        Baseline {targetProgress.find((t) => t.metric_name === 'Average Days Late')!.baseline} → 
                        Current {targetProgress.find((t) => t.metric_name === 'Average Days Late')!.current} | 
                        Gap {targetProgress.find((t) => t.metric_name === 'Average Days Late')!.gap} | 
                        Closed {targetProgress.find((t) => t.metric_name === 'Average Days Late')!.closed})
                      </>
                    )}
                  </td>
                </tr>
                
                {/* Count of Reconciling Items */}
                <tr className="border-b border-gray-100 bg-gray-50">
                  <td className="py-2 px-3 font-medium text-gray-700">Count of Reconciling Items</td>
                  {historical.map((row) => (
                    <td key={row.period_year_month} className="text-center py-2 px-3">{formatNumber(row.count_rec_items)}</td>
                  ))}
                  <td className="py-2 px-3 text-xs text-gray-500">
                    {targetProgress.find((t) => t.metric_name === 'Count of Reconciling Items') && (
                      <>
                        {targetProgress.find((t) => t.metric_name === 'Count of Reconciling Items')!.progress_pct}% of KPI Target 
                        (Target {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciling Items')!.target)} | 
                        Baseline {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciling Items')!.baseline)} → 
                        Current {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciling Items')!.current)} | 
                        Gap {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciling Items')!.gap)} | 
                        Closed {formatNumber(targetProgress.find((t) => t.metric_name === 'Count of Reconciling Items')!.closed)})
                      </>
                    )}
                  </td>
                </tr>
                
                {/* Items Aged 60+ Days */}
                <tr className="border-b border-gray-100">
                  <td className="py-2 px-3 font-medium text-gray-700">Count of Reconciling Items Aged 60+ Days</td>
                  {historical.map((row) => (
                    <td key={row.period_year_month} className="text-center py-2 px-3">{formatNumber(row.items_aged_60_plus)}</td>
                  ))}
                  <td className="py-2 px-3 text-xs text-gray-500">
                    {targetProgress.find((t) => t.metric_name === 'Items Aged 60+ Days') && (
                      <>
                        {targetProgress.find((t) => t.metric_name === 'Items Aged 60+ Days')!.progress_pct}% of KPI Target 
                        (Target {targetProgress.find((t) => t.metric_name === 'Items Aged 60+ Days')!.target} | 
                        Baseline {formatNumber(targetProgress.find((t) => t.metric_name === 'Items Aged 60+ Days')!.baseline)} → 
                        Current {formatNumber(targetProgress.find((t) => t.metric_name === 'Items Aged 60+ Days')!.current)} | 
                        Gap {formatNumber(targetProgress.find((t) => t.metric_name === 'Items Aged 60+ Days')!.gap)} | 
                        Closed {formatNumber(targetProgress.find((t) => t.metric_name === 'Items Aged 60+ Days')!.closed)})
                      </>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </CardWrapper>
  );
};

export default KeyCalloutsCard;
