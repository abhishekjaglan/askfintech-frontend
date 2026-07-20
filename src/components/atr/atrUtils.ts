/**
 * ATR Dashboard Utilities
 * Constants and utility functions for the ATR analytics dashboard.
 * Separated from components to support Fast Refresh.
 */

// =============================================================================
// CONSTANTS
// =============================================================================

export const ATR_COLORS = {
  // Status colors (matching Power BI theme)
  withPreparer: '#FFD700',      // Gold/Yellow
  withReviewer1: '#FFA500',     // Orange
  withReviewer2: '#FF8C00',     // Dark Orange
  closed: '#006400',            // Dark Green
  closedAuto: '#228B22',        // Forest Green
  open: '#8B0000',              // Dark Red
  
  // Chart palette
  primary: '#006D5B',           // Teal (NCR brand)
  secondary: '#FFD700',         // Gold
  tertiary: '#4A4A4A',          // Dark Gray
  danger: '#DC143C',            // Crimson Red
  warning: '#FFA500',           // Orange
  
  // Aging buckets (for stacked charts)
  current: '#228B22',           // Green - current/healthy
  aging1: '#90EE90',            // Light Green - 1-30 days
  aging2: '#FFD700',            // Yellow - 31-60 days
  aging3: '#FFA500',            // Orange - 61-90 days
  aging4: '#FF4500',            // Orange Red - 91-180 days
  aging5: '#DC143C',            // Red - 180+ days
  
  // Legacy aging buckets
  age030: '#228B22',            // Green - healthy
  age3160: '#FFD700',           // Yellow - warning
  age6190: '#FFA500',           // Orange - caution
  age91plus: '#DC143C',         // Red - critical
  
  // Heat map gradient
  heatLow: '#FFCDD2',           // Light red
  heatMed: '#FFF9C4',           // Light yellow
  heatHigh: '#C8E6C9',          // Light green
};

export const STATUS_ORDER = [
  'With Preparer',
  'With Reviewer Level 1',
  'With Reviewer Level 2',
  'Closed',
  'Closed (Auto)',
];

export const AGING_BUCKETS = ['Current', '1-30 Days', '31-60 Days', '61-90 Days', '91-180 Days', '180+ Days'];

export const DAYS_LATE_BUCKETS = ['1', '2', '3', '4', '5-30', '30+'];

export const VALUE_THRESHOLDS = ['$<10K', '$10K-100K', '$>100K'];

export type KeyCalloutMetricKey =
  | 'count_recons'
  | 'count_late_recons'
  | 'avg_days_late'
  | 'count_rec_items'
  | 'items_aged_60_plus';

export interface KeyCalloutBaseline {
  period: number;
  label: string;
  shortLabel: string;
  values: Record<KeyCalloutMetricKey, number>;
}

export const KEY_CALLOUT_BASELINES: KeyCalloutBaseline[] = [
  {
    period: 202511,
    label: 'Nov 25',
    shortLabel: 'Nov 25',
    values: {
      count_recons: 6626,
      count_late_recons: 1445,
      avg_days_late: 3.4,
      count_rec_items: 3085,
      items_aged_60_plus: 713,
    },
  },
  {
    period: 202512,
    label: 'Dec 25',
    shortLabel: 'Dec 25',
    values: {
      count_recons: 6330,
      count_late_recons: 1157,
      avg_days_late: 5,
      count_rec_items: 2092,
      items_aged_60_plus: 68,
    },
  },
];

const KEY_CALLOUT_TABLE_BASELINES = KEY_CALLOUT_BASELINES.filter((baseline) => baseline.period !== 202511);
const HIDDEN_KEY_CALLOUT_TABLE_PERIODS = new Set([202511]);

const KEY_CALLOUT_BASELINE_ANCHOR_PERIOD = 202512;

export type KeyCalloutTableColumn =
  | {
    kind: 'period';
    key: string;
    period: number;
  }
  | {
    kind: 'baseline';
    key: string;
    period: number;
    baseline: KeyCalloutBaseline;
  };

export function buildKeyCalloutTableColumns(
  historical: Array<{ period_year_month: number }>
): KeyCalloutTableColumn[] {
  const columns: KeyCalloutTableColumn[] = [];
  let insertedBaselines = false;
  const baselinePeriods = new Set(KEY_CALLOUT_TABLE_BASELINES.map((b) => b.period));

  historical.forEach((row) => {
    if (HIDDEN_KEY_CALLOUT_TABLE_PERIODS.has(row.period_year_month)) {
      return;
    }

    // Skip periods that are covered by baselines
    if (!baselinePeriods.has(row.period_year_month)) {
      columns.push({
        kind: 'period',
        key: `period-${row.period_year_month}`,
        period: row.period_year_month,
      });
    }

    if (!insertedBaselines && row.period_year_month === KEY_CALLOUT_BASELINE_ANCHOR_PERIOD) {
      KEY_CALLOUT_TABLE_BASELINES.forEach((baseline) => {
        columns.push({
          kind: 'baseline',
          key: `baseline-${baseline.period}`,
          period: baseline.period,
          baseline,
        });
      });
      insertedBaselines = true;
    }
  });

  if (!insertedBaselines) {
    KEY_CALLOUT_TABLE_BASELINES.forEach((baseline) => {
      columns.push({
        kind: 'baseline',
        key: `baseline-${baseline.period}`,
        period: baseline.period,
        baseline,
      });
    });
  }

  return columns;
}

export function getKeyCalloutBaseline(period?: number | string): KeyCalloutBaseline {
  const numeric = Number(period);
  const found = KEY_CALLOUT_BASELINES.find((baseline) => baseline.period === numeric);
  return found ?? KEY_CALLOUT_BASELINES[0]!;
}

export function calculateBaselinePctChange(current: number, baseline: number): number | null {
  if (baseline === 0) {
    return current > 0 ? 100 : null;
  }
  return Math.round(((current - baseline) / baseline) * 100);
}

// =============================================================================
// FORMATTERS
// =============================================================================

/**
 * Format a number as currency (abbreviated)
 * e.g., 1234567 -> "1.23M", 12345 -> "12.35K", 123 -> "123"
 */
export function formatCurrency(value: number | null | undefined, compact = false, currencyCode?: string): string {
  if (value === null || value === undefined) return '-';

  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const decimals = compact ? 1 : 2;
  const symbol = currencyCode ? `${currencyCode} ` : '$';

  if (abs >= 1_000_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000_000).toFixed(decimals)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(decimals)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${symbol}${(abs / 1_000).toFixed(decimals)}K`;
  }
  return `${sign}${symbol}${abs.toFixed(0)}`;
}

/**
 * Format a number with commas
 */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '-';
  return value.toLocaleString();
}

/**
 * Format a percentage
 */
export function formatPercent(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined) return '-';
  return `${value.toFixed(decimals)}%`;
}

/**
 * Format a period (YYYYMM as number or string) as readable date
 */
export function formatPeriod(period: number | string): string {
  const p = typeof period === 'string' ? parseInt(period, 10) : period;
  if (isNaN(p)) return String(period);
  const year = Math.floor(p / 100);
  const month = p % 100;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

/**
 * Format a period (YYYYMM) as full date
 */
export function formatPeriodFull(period: number | string): string {
  const p = typeof period === 'string' ? parseInt(period, 10) : period;
  if (isNaN(p)) return String(period);
  const year = Math.floor(p / 100);
  const month = p % 100;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// =============================================================================
// DATA TRANSFORMERS
// =============================================================================

/**
 * Group data by a key and aggregate counts
 */
export function groupByKey<T extends Record<string, unknown>>(
  data: T[],
  keyField: string,
  valueField: string = 'count'
): Map<string, number> {
  const result = new Map<string, number>();
  for (const row of data) {
    const key = String(row[keyField] || 'Unknown');
    const value = Number(row[valueField]) || 0;
    result.set(key, (result.get(key) || 0) + value);
  }
  return result;
}

/**
 * Pivot data for stacked charts - generic version
 * Input: array of objects with category, series key, and value fields
 * Output: { categories: [...], series: { [seriesName]: [...values] } }
 */
export function pivotForStackedChart<T extends Record<string, unknown>>(
  data: T[],
  categoryField: keyof T,
  seriesField: keyof T,
  valueField: keyof T
): { categories: string[]; series: Record<string, number[]> } {
  // Get unique categories and series
  const categories = [...new Set(data.map((d) => String(d[categoryField])))].sort();
  const seriesNames = [...new Set(data.map((d) => String(d[seriesField])))];
  
  // Create lookup map
  const lookup = new Map<string, number>();
  for (const row of data) {
    const key = `${row[categoryField]}-${row[seriesField]}`;
    lookup.set(key, Number(row[valueField]) || 0);
  }
  
  // Build series data
  const series: Record<string, number[]> = {};
  for (const sName of seriesNames) {
    series[sName] = categories.map((cat) => lookup.get(`${cat}-${sName}`) || 0);
  }
  
  return { categories, series };
}

// =============================================================================
// COLOR HELPERS
// =============================================================================

/**
 * Get status color
 */
export function getStatusColor(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized.includes('closed') && normalized.includes('auto')) return ATR_COLORS.closedAuto;
  if (normalized.includes('closed')) return ATR_COLORS.closed;
  if (normalized.includes('reviewer') && normalized.includes('2')) return ATR_COLORS.withReviewer2;
  if (normalized.includes('reviewer') && normalized.includes('1')) return ATR_COLORS.withReviewer1;
  if (normalized.includes('preparer')) return ATR_COLORS.withPreparer;
  return ATR_COLORS.tertiary;
}

/**
 * Get aging bucket color
 */
export function getAgingColor(bucket: string): string {
  if (bucket === 'Current') return ATR_COLORS.current;
  if (bucket.includes('1-30')) return ATR_COLORS.aging1;
  if (bucket.includes('31-60')) return ATR_COLORS.aging2;
  if (bucket.includes('61-90')) return ATR_COLORS.aging3;
  if (bucket.includes('91-180')) return ATR_COLORS.aging4;
  return ATR_COLORS.aging5;
}

/**
 * Get heat map color for percentage
 */
export function getHeatMapColor(pct: number): string {
  if (pct >= 80) return ATR_COLORS.heatHigh;
  if (pct >= 60) return ATR_COLORS.heatMed;
  return ATR_COLORS.heatLow;
}

// =============================================================================
// ACCOUNT RECONCILIATION TREND ANALYSIS ("Aging Amount Trend") HELPERS
// Shared between the live Key Callouts view (AgingAmountTrendCard) and the
// Snapshots page (AgingAmountTrendTable) so both render from identical logic.
// =============================================================================

/** Aging buckets in the order the trend table displays them, most-aged first. */
export const AGING_TREND_BUCKETS_DESC = ['180+', '91-180', '61-90', '31-60', '0-30'] as const;
export type AgingTrendBucket = (typeof AGING_TREND_BUCKETS_DESC)[number];

/** December 2024 baseline period anchoring the "% Decline Dec 2024" summary column. */
export const TREND_ANALYSIS_BASELINE_PERIOD = 202412;

export interface AgingAmountTrendCell {
  total: number;
  over100k: number;
}

export interface AgingAmountTrendRowLike {
  period_year_month: number;
  aging_bucket: string;
  total_count: number;
  over_100k_count: number;
}

export function isQuarterEndPeriod(period: number): boolean {
  const month = period % 100;
  return month === 3 || month === 6 || month === 9 || month === 12;
}

/**
 * Builds the sorted list of period columns to display (every quarter-end period plus
 * the current period, deduplicated) and a lookup map of period|bucket -> cell values.
 */
export function buildAgingAmountTrendColumns(
  rows: AgingAmountTrendRowLike[],
  currentPeriod: number | null
): { periodColumns: number[]; cellMap: Map<string, AgingAmountTrendCell> } {
  const cellMap = new Map<string, AgingAmountTrendCell>();
  rows.forEach((row) => {
    cellMap.set(`${row.period_year_month}|${row.aging_bucket}`, {
      total: row.total_count,
      over100k: row.over_100k_count,
    });
  });

  const allPeriods = [...new Set(rows.map((d) => d.period_year_month))].sort((a, b) => a - b);
  const quarterEnds = allPeriods.filter((p) => p !== currentPeriod && isQuarterEndPeriod(p));
  const periodColumns = currentPeriod !== null ? [...quarterEnds, currentPeriod] : quarterEnds;

  return { periodColumns, cellMap };
}

/** Reads a cell for a given period/bucket, summing all buckets when bucket is null ("Total" row). */
export function getAgingAmountTrendCell(
  cellMap: Map<string, AgingAmountTrendCell>,
  period: number,
  bucket: AgingTrendBucket | null
): AgingAmountTrendCell {
  if (bucket === null) {
    return AGING_TREND_BUCKETS_DESC.reduce(
      (acc, b) => {
        const cell = cellMap.get(`${period}|${b}`);
        acc.total += cell?.total ?? 0;
        acc.over100k += cell?.over100k ?? 0;
        return acc;
      },
      { total: 0, over100k: 0 }
    );
  }
  const cell = cellMap.get(`${period}|${bucket}`);
  return { total: cell?.total ?? 0, over100k: cell?.over100k ?? 0 };
}
