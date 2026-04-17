/**
 * CATM Components Index
 * Exports all CATM-specific dashboard components.
 */

// Dashboard placeholder (for when full CATM dashboard is not needed)
export { default as CATMDashboardPlaceholder } from './CATMDashboardPlaceholder';

// KPI Summary
export { default as CATMKPISummaryCard } from './CATMKPISummaryCard';

// Source & Segment Analysis
export { default as CATMSourceBreakdownCard } from './CATMSourceBreakdownCard';
export { default as CATMSegmentAnalysisCard } from './CATMSegmentAnalysisCard';
export { default as CATMLedgerBreakdownCard } from './CATMLedgerBreakdownCard';

// Trends
export { default as CATMPeriodTrendsCard } from './CATMPeriodTrendsCard';

// User Activity
export { default as CATMTopUsersTableCard } from './CATMTopUsersTableCard';

// Filter Dropdowns
export { default as CATMFilterDropdowns } from './CATMFilterDropdowns';

// Shared utilities
export * from './shared';
