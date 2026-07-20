/**
 * ATR Analytics API Service
 * Typed Axios calls for the ATR (Account Reconciliation) analytics dashboard endpoints.
 * Supports multi-select filters (string arrays joined with commas).
 */

import apiClient from './api';

// =============================================================================
// TYPES
// =============================================================================

export interface ATRFilters {
  period?: string[];
  source?: 'NCR' | 'CATM';
  region?: string[];
  orgUnit?: string[];
  department?: string[];
  status?: string[];
  statusDetailed?: string[];
  riskRating?: string[];
  rejectionStatus?: string;
  overdueStatus?: string;
  ledger?: string[];
  company?: string[];
  accountId?: string;
  preparer?: string[];
  reviewer1?: string[];
  reviewer2?: string[];
  accountType?: string[];
  itemType?: string[];
  impact?: string[];
  reconcilingItemType?: string[];
  excludeReconcilingItemType?: string[];
  valueThreshold?: string;
  frequency?: string[];
  agingBracket?: string[];
}

export interface ATR2KPISummary {
  closed_count: number;
  open_count: number;
  total_count: number;
  closed_balance_abs: number;
  open_balance_abs: number;
  total_balance_abs: number;
  pct_closed: number;
  last_load_time: string;
}

export interface ATR4KPISummary {
  total_items: number;
  open_items: number;
  total_amount: number;
  avg_days_open: number | null;
  items_by_status?: StatusCount[];
  value_by_status?: StatusValue[];
}

export interface StatusCount {
  status: string;
  count: number;
}

export interface StatusValue {
  status: string;
  net_amount: number;
  abs_amount: number;
}

export interface HistoricalKPISummary {
  count_recons: number;
  count_recons_pct_change: number;
  count_late_recons: number;
  count_late_recons_pct_change: number;
  avg_days_late: number | null;
  avg_days_late_pct_change: number | null;
}

export interface RecItemsKPISummary {
  count_rec_items: number;
  count_rec_items_pct_change: number;
  abs_value_rec_items: number;
  abs_value_rec_items_pct_change: number;
  count_rejected_recons: number;
  count_rejected_recons_pct_change: number;
}

export interface StatusByDimensionRow {
  dimension: string;
  status_detailed: string;
  count: number;
}

// Type aliases for specific dimension cards
export interface StatusByOrgUnitRow {
  organizational_unit: string;
  closed_count: number;
  open_count: number;
}

export interface StatusByRegionRow {
  region: string;
  closed_count: number;
  open_count: number;
}

export interface AgingRow {
  region: string;
  aging_bucket: string;
  count: number;
  total_balance: number;
}

export interface RejectionRow {
  organizational_unit?: string;
  region?: string;
  rejection_count: number;
}

export interface BalanceRow {
  organizational_unit?: string;
  region?: string;
  closed_balance_abs: number;
  open_balance_abs: number;
}

export interface ItemsByDimensionRow {
  dimension_value: string;
  item_count: number;
  total_amount: number;
}

export interface FilterOptions {
  periods: string[];
  regions: string[];
  organizational_units: string[];
  statuses: string[];
  value_thresholds: string[];
}

export interface DrilldownOptions {
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface PctClosedRow {
  region: string;
  organizational_unit: string;
  pct_closed: number;
  total_count: number;
  closed_count: number;
}

export interface ReconcilingValueRow {
  region: string;
  organizational_unit: string;
  abs_value: number;
}

export interface OpenQueueRow {
  preparer: string;
  status_detailed: string;
  count: number;
}

export interface RejectionBucketRow {
  bucket: string;
  count: number;
}

export interface AgingCountRow {
  region: string;
  value_threshold: string;
  aging_bucket: string;
  count: number;
}

export interface AgingAmountRow {
  region: string;
  aging_bucket: string;
  net_amount: number;
  abs_amount: number;
}

export interface TrendDataRow {
  period_year_month: number;
  dimension: string;
  count: number;
}

export interface AgingTrendRow {
  aging_bucket: string;
  period_year_month: number;
  count: number;
}

export interface DaysLateBucketRow {
  period_year_month: number;
  days_late_bucket: string;
  count: number;
}

export interface ATR2DrilldownRow {
  id: number;
  year: number;
  month: string;
  status: string;
  status_detailed: string;
  account_id: string;
  region: string | null;
  rejection_status: string;
  ledger: string | null;
  name: string | null;
  preparer: string | null;
  reviewer_1: string | null;
  reviewer_2: string | null;
  days_overdue: number | null;
  rejections_count: number | null;
  source_system_balance: number | null;
  source: string;
}

export interface ATR4DrilldownRow {
  id: number;
  year: number;
  month: string;
  status_detailed: string | null;
  account_id: string;
  atleos_region: string | null;
  catm_region: string | null;
  age: number | null;
  name: string | null;
  type: string | null;
  account_type: string | null;
  reconciling_item_type: string | null;
  impact: string | null;
  rec_rejection_status: string;
  amount: number | null;
  dollar_bracket: string;
  short_description: string | null;
  source: string;
}

export interface DrilldownResult<T> {
  rows: T[];
  total: number;
  hasMore: boolean;
  nextCursor: number | null;
}

export interface ATRFilterOptions {
  periods: number[];
  sources: string[];
  regions: string[];
  orgUnits: string[];
  departments: string[];
  statuses: string[];
  statusesDetailed: string[];
  riskRatings: string[];
  ledgers: string[];
  companies: string[];
  preparers: string[];
  reviewers: string[];
  accountTypes: string[];
  itemTypes: string[];
  impacts: string[];
  reconcilingItemTypes: string[];
  frequencies: string[];
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Convert filter object to query params string.
 * Arrays are joined with commas.
 */
function filtersToParams(filters: ATRFilters): Record<string, string> {
  const params: Record<string, string> = {};

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      if (value.length > 0) {
        params[key] = value.join(',');
      }
    } else {
      params[key] = String(value);
    }
  }

  // Backward-compatible alias for endpoints expecting snake_case query key.
  if (params.agingBracket) {
    params.aging_bucket = params.agingBracket;
  }

  return params;
}

// =============================================================================
// API FUNCTIONS
// =============================================================================

// Filter Options
export async function fetchFilterOptions(): Promise<ATRFilterOptions> {
  const { data } = await apiClient.get('/atr/filters');
  return data.data;
}

// Simplified filter options (for dashboard)
export async function fetchFilters(): Promise<FilterOptions> {
  const { data } = await apiClient.get('/atr/filters');
  return data.data;
}

// Tab 1: Current Status (ATR2)
export async function fetchKPIsCurrent(filters: ATRFilters): Promise<ATR2KPISummary> {
  const { data } = await apiClient.get('/atr/kpis/current', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchStatusByOrgUnit(filters: ATRFilters): Promise<StatusByDimensionRow[]> {
  const { data } = await apiClient.get('/atr/status-by-org-unit', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchStatusByRegion(filters: ATRFilters): Promise<StatusByDimensionRow[]> {
  const { data } = await apiClient.get('/atr/status-by-region', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchPctClosed(filters: ATRFilters): Promise<PctClosedRow[]> {
  const { data } = await apiClient.get('/atr/pct-closed', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchReconcilingValue(filters: ATRFilters): Promise<ReconcilingValueRow[]> {
  const { data } = await apiClient.get('/atr/reconciling-value', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchOpenQueue(filters: ATRFilters, limit = 15): Promise<OpenQueueRow[]> {
  const { data } = await apiClient.get('/atr/open-queue', {
    params: { ...filtersToParams(filters), limit: String(limit) },
  });
  return data.data;
}

export async function fetchRejections(filters: ATRFilters): Promise<RejectionBucketRow[]> {
  const { data } = await apiClient.get('/atr/rejections', { params: filtersToParams(filters) });
  return data.data;
}

// Tab 2: Aging & Items (ATR4)
export async function fetchKPIsItems(filters: ATRFilters): Promise<ATR4KPISummary> {
  const { data } = await apiClient.get('/atr/kpis/items', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchAgingCount(filters: ATRFilters): Promise<AgingCountRow[]> {
  const { data } = await apiClient.get('/atr/aging-count', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchAgingAmount(filters: ATRFilters): Promise<AgingAmountRow[]> {
  const { data } = await apiClient.get('/atr/aging-amount', { params: filtersToParams(filters) });
  return data.data;
}

// Tab 3: Historical Overview (ATR2)
export async function fetchKPIsHistorical(filters: ATRFilters): Promise<HistoricalKPISummary> {
  const { data } = await apiClient.get('/atr/kpis/historical', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchReconsByRegion(filters: ATRFilters): Promise<TrendDataRow[]> {
  const { data } = await apiClient.get('/atr/historical/recons-by-region', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchLateByRegion(filters: ATRFilters): Promise<TrendDataRow[]> {
  const { data } = await apiClient.get('/atr/historical/late-by-region', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchAgingTrends(filters: ATRFilters): Promise<AgingTrendRow[]> {
  const { data } = await apiClient.get('/atr/historical/aging-trends', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchLateByDays(filters: ATRFilters): Promise<DaysLateBucketRow[]> {
  const { data } = await apiClient.get('/atr/historical/late-by-days', { params: filtersToParams(filters) });
  return data.data;
}

// Tab 4: Rec Items & Rejections
export async function fetchRecItemsKPIs(filters: ATRFilters): Promise<RecItemsKPISummary> {
  const { data } = await apiClient.get('/atr/kpis/rec-items', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchRecItemsByRegion(filters: ATRFilters): Promise<TrendDataRow[]> {
  const { data } = await apiClient.get('/atr/historical/rec-items-by-region', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchRejectionsTrend(filters: ATRFilters): Promise<TrendDataRow[]> {
  const { data } = await apiClient.get('/atr/historical/rejections-trend', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchLatePrepared(filters: ATRFilters): Promise<DaysLateBucketRow[]> {
  const { data } = await apiClient.get('/atr/historical/late-prepared', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchLateReviewed(filters: ATRFilters): Promise<DaysLateBucketRow[]> {
  const { data } = await apiClient.get('/atr/historical/late-reviewed', { params: filtersToParams(filters) });
  return data.data;
}

// Drilldown
export async function fetchDrilldownATR2(
  filters: ATRFilters,
  options?: DrilldownOptions
): Promise<DrilldownResult<Record<string, unknown>>> {
  const params: Record<string, string> = {
    ...filtersToParams(filters),
    limit: String(options?.limit || 50),
    offset: String(options?.offset || 0),
  };
  if (options?.sortBy) {
    params.sortBy = options.sortBy;
    params.sortDir = options.sortDir || 'asc';
  }
  const { data } = await apiClient.get('/atr/drilldown/atr2', { params });
  return data.data;
}

export async function fetchDrilldownATR4(
  filters: ATRFilters,
  options?: DrilldownOptions
): Promise<DrilldownResult<Record<string, unknown>>> {
  const params: Record<string, string> = {
    ...filtersToParams(filters),
    limit: String(options?.limit || 50),
    offset: String(options?.offset || 0),
  };
  if (options?.sortBy) {
    params.sortBy = options.sortBy;
    params.sortDir = options.sortDir || 'asc';
  }
  const { data } = await apiClient.get('/atr/drilldown/atr4', { params });
  return data.data;
}

// Balance by dimension
export async function fetchBalanceByOrgUnit(filters: ATRFilters): Promise<BalanceRow[]> {
  const { data } = await apiClient.get('/atr/balance-by-org-unit', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchBalanceByRegion(filters: ATRFilters): Promise<BalanceRow[]> {
  const { data } = await apiClient.get('/atr/balance-by-region', { params: filtersToParams(filters) });
  return data.data;
}

// Rejections by dimension
export async function fetchRejectionsByOrgUnit(filters: ATRFilters): Promise<RejectionRow[]> {
  const { data } = await apiClient.get('/atr/rejections-by-org-unit', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchRejectionsByRegion(filters: ATRFilters): Promise<RejectionRow[]> {
  const { data } = await apiClient.get('/atr/rejections-by-region', { params: filtersToParams(filters) });
  return data.data;
}

// Items by dimension
export async function fetchItemsByRegion(filters: ATRFilters): Promise<ItemsByDimensionRow[]> {
  const { data } = await apiClient.get('/atr/items-by-region', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchItemsByOrgUnit(filters: ATRFilters): Promise<ItemsByDimensionRow[]> {
  const { data } = await apiClient.get('/atr/items-by-org-unit', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchItemsByAmount(filters: ATRFilters): Promise<ItemsByDimensionRow[]> {
  const { data } = await apiClient.get('/atr/items-by-amount', { params: filtersToParams(filters) });
  return data.data;
}

// =============================================================================
// KEY CALLOUTS
// =============================================================================

export interface KeyCalloutsData {
  current_period: number;
  comparison_period: number;
  count_recons: number;
  count_late_recons: number;
  avg_days_late: number;
  count_rec_items: number;
  items_aged_60_plus: number;
  count_recons_pct_change: number | null;
  count_late_recons_pct_change: number | null;
  avg_days_late_pct_change: number | null;
  count_rec_items_pct_change: number | null;
  items_aged_60_plus_pct_change: number | null;
  benchmark_period: number;
  benchmark_count_rec_items: number;
  benchmark_items_aged_60_plus: number;
}

export interface KeyCalloutsHistoricalRow {
  period_year_month: number;
  count_recons: number;
  count_late_recons: number;
  avg_days_late: number | null;
  count_rec_items: number;
  items_aged_60_plus: number;
}

export interface KPITargetProgress {
  metric_name: string;
  target: number;
  baseline: number;
  current: number;
  gap: number;
  closed: number;
  progress_pct: number;
}

export interface ItemsByRegionAmountRow {
  region: string;
  value_threshold: string;
  period_year_month: number;
  item_count: number;
  source: string;
}

export interface AgingRegionSummaryRow {
  region: string;
  aging_bucket: string;
  period_year_month: number;
  item_count: number;
  pct_aged_60_plus: number | null;
  mom_change?: number | null;
}

export interface AgingAmountTrendRow {
  period_year_month: number;
  aging_bucket: string;
  total_count: number;
  over_100k_count: number;
}

// currentPeriod is resolved server-side from the `period` filter (same rule as every
// other ATR visual) so the highlighted "current period" column always matches the
// dashboard's period filter selection instead of always showing the newest loaded period.
export interface AgingAmountTrendResponse {
  currentPeriod: number;
  rows: AgingAmountTrendRow[];
}

// =============================================================================
// KEY CALLOUTS SNAPSHOTS
// =============================================================================

export interface KeyCalloutsSnapshotData {
  keyCallouts: KeyCalloutsData;
  historical: KeyCalloutsHistoricalRow[];
  targetProgress: KPITargetProgress[];
  itemsByRegionAmount: ItemsByRegionAmountRow[];
  agingRegionSummary: AgingRegionSummaryRow[];
  agingAmountTrend?: AgingAmountTrendRow[];
}

export interface KeyCalloutsSnapshotSummary {
  snapshot_id: number;
  snapshot_date: string;
  created_at: string;
  current_period: number;
  comparison_period: number;
  title?: string;
  snapshot_type: 'automatic' | 'manual';
  created_by_user_id?: string | null;
  created_by_email?: string | null;
}

export interface KeyCalloutsSnapshotRecord extends KeyCalloutsSnapshotSummary {
  filters: ATRFilters;
  payload: KeyCalloutsSnapshotData;
}

export async function fetchKeyCallouts(filters: ATRFilters, comparePeriod?: number): Promise<KeyCalloutsData> {
  const params: Record<string, string> = filtersToParams(filters);
  if (comparePeriod) params.comparePeriod = String(comparePeriod);
  const { data } = await apiClient.get('/atr/key-callouts', { params });
  return data.data;
}

export async function fetchKeyCalloutsHistorical(filters: ATRFilters): Promise<KeyCalloutsHistoricalRow[]> {
  const { data } = await apiClient.get('/atr/key-callouts/historical', { params: filtersToParams(filters) });
  return data.data;
}

export async function fetchKPITargetProgress(filters: ATRFilters, comparePeriod?: number): Promise<KPITargetProgress[]> {
  const params: Record<string, string> = filtersToParams(filters);
  if (comparePeriod) params.comparePeriod = String(comparePeriod);
  const { data } = await apiClient.get('/atr/key-callouts/target-progress', { params });
  return data.data;
}

export async function fetchItemsByRegionAmount(filters: ATRFilters, comparePeriod?: number): Promise<ItemsByRegionAmountRow[]> {
  const params: Record<string, string> = filtersToParams(filters);
  if (comparePeriod) params.comparePeriod = String(comparePeriod);
  const { data } = await apiClient.get('/atr/items-by-region-amount', { params });
  return data.data;
}

export async function fetchAgingRegionSummary(filters: ATRFilters, comparePeriod?: number): Promise<AgingRegionSummaryRow[]> {
  const params: Record<string, string> = filtersToParams(filters);
  if (comparePeriod) params.comparePeriod = String(comparePeriod);
  const { data } = await apiClient.get('/atr/aging-region-summary', { params });
  return data.data;
}

export async function fetchAgingAmountTrendAnalysis(filters: ATRFilters): Promise<AgingAmountTrendResponse> {
  const { data } = await apiClient.get('/atr/aging-amount-trend', { params: filtersToParams(filters) });
  return data.data;
}

// Cache Management
export async function invalidateCache(): Promise<void> {
  await apiClient.post('/atr/cache/invalidate');
}

// =============================================================================
// KEY CALLOUTS SNAPSHOTS
// =============================================================================

export async function createKeyCalloutsSnapshot(
  filters: ATRFilters,
  snapshotDate: string,
  comparePeriod?: number,
  title?: string,
): Promise<KeyCalloutsSnapshotRecord> {
  const body: Record<string, unknown> = { filters, snapshotDate };
  if (comparePeriod !== undefined) body.comparePeriod = comparePeriod;
  if (title) body.title = title;
  const { data } = await apiClient.post('/atr/key-callouts/snapshot', body);
  return data.data;
}

export async function listKeyCalloutsSnapshots(): Promise<KeyCalloutsSnapshotSummary[]> {
  const { data } = await apiClient.get('/atr/key-callouts/snapshots');
  return data.data;
}

export async function fetchKeyCalloutsSnapshot(
  snapshotId: number,
): Promise<KeyCalloutsSnapshotRecord | null> {
  const { data } = await apiClient.get('/atr/key-callouts/snapshot', {
    params: { snapshotId },
  });
  return data.data;
}

export interface SnapshotScheduleInfo {
  next_run_at: string | null;
  business_date: string | null;
  source: 'scheduled' | 'computed' | 'unknown';
  timezone: string;
}

export async function fetchSnapshotSchedule(): Promise<SnapshotScheduleInfo> {
  const { data } = await apiClient.get('/atr/snapshot-schedule');
  return data.data;
}
