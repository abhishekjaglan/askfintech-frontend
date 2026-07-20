/**
 * ATR Components Barrel Export
 */

// Utilities and constants (from atrUtils.ts - non-React)
export {
  ATR_COLORS,
  STATUS_ORDER,
  AGING_BUCKETS,
  DAYS_LATE_BUCKETS,
  VALUE_THRESHOLDS,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatPeriod,
  formatPeriodFull,
  groupByKey,
  pivotForStackedChart,
  getStatusColor,
  getAgingColor,
  getHeatMapColor,
} from './atrUtils';

// Shared React components
export {
  SourceToggle,
  CardWrapper,
  KPITile,
  Tabs,
  MultiSelect,
} from './shared';

// Card components
export { default as ATRKPISummaryCard } from './ATRKPISummaryCard';
export { default as StatusByOrgUnitCard } from './StatusByOrgUnitCard';
export { default as StatusByRegionCard } from './StatusByRegionCard';
export { default as PctClosedCard } from './PctClosedCard';
export { default as AgingCountCard } from './AgingCountCard';
export { default as AgingAmountCard } from './AgingAmountCard';
export { default as ItemsSummaryCard } from './ItemsSummaryCard';
export { default as ItemsByRegionCard } from './ItemsByRegionCard';
export { default as ItemsByOrgUnitCard } from './ItemsByOrgUnitCard';
export { default as ItemsByAmountCard } from './ItemsByAmountCard';
export { default as HistoricalTrendCard } from './HistoricalTrendCard';
export { default as RejectionsByOrgUnitCard } from './RejectionsByOrgUnitCard';
export { default as RejectionsByRegionCard } from './RejectionsByRegionCard';
export { default as BalanceByOrgUnitCard } from './BalanceByOrgUnitCard';
export { default as BalanceByRegionCard } from './BalanceByRegionCard';

// Key Callouts (December 2025 Benchmark)
export { default as KeyCalloutsCard } from './KeyCalloutsCard';
export { default as RecItemsByRegionAmountCard } from './RecItemsByRegionAmountCard';
export { default as AgingRegionSummaryCard } from './AgingRegionSummaryCard';

// Filter Panel
export { default as ATRFilterPanel } from './ATRFilterPanel';

// Pages
export { default as ATRDashboard } from './ATRDashboard';
export { default as ATRDrilldown } from './ATRDrilldown';
