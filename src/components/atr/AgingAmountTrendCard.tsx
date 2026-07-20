/**
 * Aging Amount Trend Card
 * "Account Reconciliation Trend Analysis" - combines the aging-bucket breakdown
 * (see AgingRegionSummaryCard) with the >$100K amount-threshold split
 * (see RecItemsByRegionAmountCard) into a single trended table: period x aging
 * bucket x amount-threshold, running from the Dec-2024 baseline through the
 * latest loaded period, plus a "% Decline Dec 2024" summary column.
 *
 * The actual table markup/logic lives in AgingAmountTrendTable so it's shared
 * byte-for-byte with the Snapshots page (AgingAmountTrendSnapshotCard) - this
 * component just handles fetching live data, loading/error state, and export.
 */

import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { CardWrapper } from './shared';
import AgingAmountTrendTable from './AgingAmountTrendTable';
import { fetchAgingAmountTrendAnalysis } from '../../services/atrAnalyticsApi';
import type { ATRFilters, AgingAmountTrendResponse } from '../../services/atrAnalyticsApi';
import ExportPanel from './ExportPanel';
import type { ExportItem } from './ExportPanel';
import { exportToPDF, exportToPNG } from '../../utils/exportUtils';

interface Props {
  filters: ATRFilters;
}

const AgingAmountTrendCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<AgingAmountTrendResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAgingAmountTrendAnalysis(filters)
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load data');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters]);

  const rows = data?.rows ?? [];
  // Server resolves "current period" the same way as every other ATR4 visual on
  // this dashboard (honors the period filter when it points at a valid period,
  // else falls back to the true latest) - see atrRepository.getAgingAmountTrendAnalysis.
  const currentPeriod = data?.currentPeriod ?? null;

  const handleExportPNG = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPNG(contentRef.current, 'account_reconciliation_trend_analysis');
  }, []);

  const handleExportPDF = useCallback(async () => {
    if (!contentRef.current) return;
    await exportToPDF(contentRef.current, 'account_reconciliation_trend_analysis', {
      title: 'Account Reconciliation Trend Analysis',
      orientation: 'landscape',
    });
  }, []);

  const exportItems: ExportItem[] = useMemo(
    () => [{ id: 'full', label: 'Full Visual', exportPNG: handleExportPNG, exportPDF: handleExportPDF }],
    [handleExportPNG, handleExportPDF]
  );

  return (
    <CardWrapper
      title="Account Reconciliation Trend Analysis"
      loading={loading}
      error={error}
      headerRight={<ExportPanel disabled={loading || !rows.length} items={exportItems} />}
    >
      <AgingAmountTrendTable ref={contentRef} rows={rows} currentPeriod={currentPeriod} />
    </CardWrapper>
  );
};

export default AgingAmountTrendCard;

