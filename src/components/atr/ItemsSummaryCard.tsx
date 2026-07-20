/**
 * Items Summary Card
 * Displays KPI tiles for reconciling items from ATR4 table
 */

import React, { useEffect, useState } from 'react';
import { CardWrapper, KPITile } from './shared';
import { formatNumber, formatCurrency } from './atrUtils';
import { fetchKPIsItems } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ATR4KPISummary } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const ItemsSummaryCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<ATR4KPISummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchKPIsItems(filters);
        if (!cancelled) setData(result);
      } catch (err: unknown) {
        if (!cancelled) setError((err as Error)?.message || 'Failed to load items KPIs');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadData();
    return () => { cancelled = true; };
  }, [filters]);

  return (
    <CardWrapper title="Reconciling Items Summary" loading={loading} error={error}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPITile
          label="Total Items"
          value={data ? formatNumber(data.total_items) : '-'}
        />
        <KPITile
          label="Open Items"
          value={data ? formatNumber(data.open_items) : '-'}
          className="bg-yellow-50"
        />
        <KPITile
          label="Total Amount"
          value={data ? formatCurrency(data.total_amount) : '-'}
        />
        <KPITile
          label="Avg Days Open"
          value={data ? `${data.avg_days_open?.toFixed(0) || '-'}` : '-'}
          subValue="days"
        />
      </div>
    </CardWrapper>
  );
};

export default ItemsSummaryCard;
