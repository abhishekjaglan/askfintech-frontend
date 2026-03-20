/**
 * Historical KPI Summary Card
 * Displays 3 KPI tiles with MoM % change:
 * - Count of Reconciliations
 * - Count of Late Reconciliations
 * - Average Days Late
 */

import React, { useEffect, useState } from 'react';
import { CardWrapper, KPITile } from './shared';
import { formatNumber } from './atrUtils';
import { fetchKPIsHistorical } from '../../services/atrAnalyticsApi';
import type { ATRFilters, HistoricalKPISummary } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const HistoricalKPISummaryCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<HistoricalKPISummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchKPIsHistorical(filters);
        if (!cancelled) {
          setData(result);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError((err as Error)?.message || 'Failed to load historical KPIs');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [filters]);

  return (
    <CardWrapper
      title="Historical KPIs"
      loading={loading}
      error={error}
      headerRight={
        <span className="text-xs text-gray-400">Month-over-Month Comparison</span>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KPITile
          label="Count of Reconciliations"
          value={data ? formatNumber(data.count_recons) : '-'}
          changePercent={data?.count_recons_pct_change ?? null}
          className="bg-blue-50"
        />
        <KPITile
          label="Count of Late Reconciliations"
          value={data ? formatNumber(data.count_late_recons) : '-'}
          changePercent={data?.count_late_recons_pct_change ?? null}
          className="bg-red-50"
        />
        <KPITile
          label="Average Days Late"
          value={data?.avg_days_late !== null && data?.avg_days_late !== undefined 
            ? data.avg_days_late.toFixed(1) 
            : '-'}
          changePercent={data?.avg_days_late_pct_change ?? null}
          className="bg-amber-50"
        />
      </div>
    </CardWrapper>
  );
};

export default HistoricalKPISummaryCard;
