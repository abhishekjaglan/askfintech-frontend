/**
 * ATR KPI Summary Card
 * Displays 6 KPI tiles for current month status: Closed/Open/Total counts and balances
 */

import React, { useEffect, useState } from 'react';
import { CardWrapper, KPITile } from './shared';
import { formatNumber, formatCurrency } from './atrUtils';
import { fetchKPIsCurrent } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ATR2KPISummary } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const ATRKPISummaryCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<ATR2KPISummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchKPIsCurrent(filters);
        if (!cancelled) {
          setData(result);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError((err as Error)?.message || 'Failed to load KPIs');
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

  const lastRefresh = data?.last_load_time
    ? new Date(data.last_load_time).toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZoneName: 'short',
      })
    : '-';

  return (
    <CardWrapper
      title="Reconciliation Summary"
      loading={loading}
      error={error}
      headerRight={
        <span className="text-xs text-gray-400">
          Up to Date as of: {lastRefresh}
        </span>
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Count Section */}
        <div className="col-span-2 lg:col-span-3 mb-2">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Reconciliation Count</h4>
        </div>
        <KPITile
          label="Closed"
          value={data ? formatNumber(data.closed_count) : '-'}
          className="bg-green-50"
        />
        <KPITile
          label="Open"
          value={data ? formatNumber(data.open_count) : '-'}
          className="bg-yellow-50"
        />
        <KPITile
          label="Total"
          value={data ? formatNumber(data.total_count) : '-'}
          subValue={data ? `${data.pct_closed.toFixed(1)}% closed` : undefined}
        />

        {/* Balance Section */}
        <div className="col-span-2 lg:col-span-3 mt-4 mb-2">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Account Balance (Abs)</h4>
        </div>
        <KPITile
          label="Closed"
          value={data ? formatCurrency(data.closed_balance_abs) : '-'}
          className="bg-green-50"
        />
        <KPITile
          label="Open"
          value={data ? formatCurrency(data.open_balance_abs) : '-'}
          className="bg-yellow-50"
        />
        <KPITile
          label="Total"
          value={data ? formatCurrency(data.total_balance_abs) : '-'}
        />
      </div>
    </CardWrapper>
  );
};

export default ATRKPISummaryCard;
