/**
 * MJE Analytics API Service
 * Typed Axios calls for the MJE analytics dashboard endpoints.
 * Supports multi-select filters (string arrays joined with commas)
 * and line/header granularity toggle.
 */

import apiClient from './api';

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

export type Granularity = 'header' | 'line' | 'batch';

/**
 * Threshold column type for dollar bucket calculations.
 * - 'net': Use net USD amount (debit - credit) — default
 * - 'debit': Use debit USD amount only
 * - 'credit': Use credit USD amount only
 * - 'smart': Try debit first, then credit, then net (prefers non-zero)
 */
export type ThresholdColumn = 'net' | 'debit' | 'credit' | 'smart';

export type RegionSource = 'company' | 'ledger';

export interface MJEFilters {
    dateFrom?: string;
    dateTo?: string;
    region?: string[];
    entryType?: string[];
    userId?: string[];
    currency?: string[];
    account?: string[];
    hfmProduct?: string[];
    period?: string[];
    year?: string[];
    ledgerName?: string[];
    ledgerType?: string[];
    department?: string[];
    hrDepartment?: string[];
    companyName?: string[];
    dollarBucket?: string;
    dollarBucketColumn?: ThresholdColumn; // which column was used for bucketing (for drilldown filtering)
    includeReversals?: string;  // 'true' | 'false'
    regionSource?: RegionSource; // toggle between company hierarchy and ledger-based region
}

export interface KPISummary {
    total_journals: number;
    total_usd_volume: number;
    unique_users: number;
    unique_regions: number;
    unique_accounts: number;
    unique_entry_types: number;
    unique_currencies: number;
    total_debits_usd: number;
    total_credits_usd: number;
}

export interface PeriodKPI {
    period: number;
    journal_count: number;
    usd_volume: number;
    unique_users: number;
    unique_accounts: number;
}

export interface TopAccountRow {
    account: string;
    journal_count: number;
    usd_volume: number;
    total_debits: number;
    total_credits: number;
    unique_users: number;
    unique_regions: number;
}

export interface AccountTrendRow {
    period: string;
    account: string;
    journal_count: number;
    usd_volume: number;
}

export interface RegionRow {
    region: string;
    journal_count: number;
    usd_volume: number;
    unique_users: number;
    unique_accounts: number;
    unique_entry_types: number;
}

export interface RegionByEntryTypeRow {
    region: string;
    entry_type: string;
    journal_count: number;
    usd_volume: number;
}

export interface RegionByPeriodRow {
    region: string;
    period: number;
    entry_type: string;
    journal_count: number;
    usd_volume: number;
}

export interface RegionByPeriodTotalRow {
    region: string;
    period: number;
    journal_count: number;
    usd_volume: number;
}

export interface RegionByPeriodComparison {
    periods: number[];
    data: RegionByPeriodRow[];
    totals?: RegionByPeriodTotalRow[];
}

export interface UserActivityRow {
    user_id: string;
    journal_count: number;
    usd_volume: number;
    unique_accounts: number;
    unique_regions: number;
    unique_entry_types: number;
    active_periods: number;
    // Employee hierarchy fields (from employee_hierarchy lookup)
    employee_name?: string;
    employee_type?: string;
    hr_department?: string;
    manager_level_03?: string;
}

export interface UserTrendRow {
    period: string;
    user_id: string;
    journal_count: number;
    usd_volume: number;
    // Employee hierarchy fields (from employee_hierarchy lookup)
    employee_name?: string;
    employee_type?: string;
    hr_department?: string;
    manager_level_03?: string;
}

export interface EntryTypeTrendRow {
    period: string;
    entry_type: string;
    journal_count: number;
    usd_volume: number;
}

export interface RegionDayTrendRow {
    period: string;
    region: string;
    journal_count: number;
    usd_volume: number;
}

export interface HFMProductRow {
    hfm_product: string;
    journal_count: number;
    usd_volume: number;
    unique_users: number;
    unique_regions: number;
}

export interface CurrencyRow {
    currency: string;
    journal_count: number;
    usd_volume: number;
}

export interface MatrixResult {
    dimensions: string[];
    data: Record<string, any>[];
    rowCount: number;
}

export interface FilterOptions {
    regions: string[];
    entryTypes: string[];
    currencies: string[];
    accounts: string[];
    hfmProducts: string[];
    periods: number[];
    years: number[];
    dateRange: { min_date: string | null; max_date: string | null };
    departments: string[];
    ledgerNames: string[];
    ledgerTypes: string[];
    ledgerBasedRegions: string[];
    hrDepartments: string[];
    posterIds: { id: string; name: string }[];
}

export interface DepartmentRow {
    department: string;
    journal_count: number;
    usd_volume: number;
    unique_users: number;
    unique_regions: number;
}

export interface UserCompanyTrendRow {
    period: string;
    user_id: string;
    company_name: string;
    journal_count: number;
    // Employee hierarchy fields (from employee_hierarchy lookup)
    employee_name?: string;
    employee_type?: string;
    hr_department?: string;
    manager_level_03?: string;
}

export interface DollarThresholdRow {
    region: string;
    dollar_bucket: string;
    journal_count: number;
}

export interface ThresholdCompanySummaryRow {
    company_name: string;
    company_code: string;
    total_journals: number;
}

export interface ApproverDistributionEntry {
    approver_count: number;
    header_count: number;
}

export interface ThresholdCompanyBucketRow {
    bucket_id: number;
    dollar_bucket: string;
    journal_count: number;
    approver_distribution: ApproverDistributionEntry[];
}

export interface ThresholdRegionSummaryRow {
    region: string;
    total_journals: number;
}

export interface MJEReclassBucketClassificationRow {
    seq: number;
    bucket: string;
    header_count: number;
}

export interface MJEReclassBucketClassificationValidation {
    total_headers: number;
    sum_bucket_headers: number;
    delta: number;
}

export interface MJEReclassBucketClassificationResult {
    buckets: MJEReclassBucketClassificationRow[];
    validation: MJEReclassBucketClassificationValidation;
}

export interface HRDepartmentBreakdownRow {
    department: string;
    user_count: number;
    total_journals: number;
    total_usd_volume: number;
    unique_accounts: number;
    unique_regions: number;
    active_periods: number;
}

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

/**
 * Builds query params from filters.
 * Array filters are joined with commas for the backend to parse.
 */
function buildParams(
    filters: MJEFilters,
    extra?: Record<string, any>,
    granularity?: Granularity
): Record<string, string> {
    const params: Record<string, string> = {};

    if (filters.dateFrom) params.dateFrom = filters.dateFrom;
    if (filters.dateTo) params.dateTo = filters.dateTo;
    if (filters.region?.length) params.region = filters.region.join('|');
    if (filters.entryType?.length) params.entryType = filters.entryType.join('|');
    if (filters.userId?.length) params.userId = filters.userId.join('|');
    if (filters.currency?.length) params.currency = filters.currency.join('|');
    if (filters.account?.length) params.account = filters.account.join('|');
    if (filters.hfmProduct?.length) params.hfmProduct = filters.hfmProduct.join('|');
    if (filters.period?.length) params.period = filters.period.join('|');
    if (filters.year?.length) params.year = filters.year.join('|');
    if (filters.ledgerName?.length) params.ledgerName = filters.ledgerName.join('|');
    if (filters.ledgerType?.length) params.ledgerType = filters.ledgerType.join('|');
    if (filters.department?.length) params.department = filters.department.join('|');
    if (filters.hrDepartment?.length) params.hrDepartment = filters.hrDepartment.join('|');
    if (filters.companyName?.length) params.companyName = filters.companyName.join('|');
    if (filters.dollarBucket) params.dollarBucket = filters.dollarBucket;
    if (filters.dollarBucketColumn) params.dollarBucketColumn = filters.dollarBucketColumn;
    if (filters.includeReversals) params.includeReversals = filters.includeReversals;
    if (filters.regionSource) params.regionSource = filters.regionSource;

    if (granularity) params.granularity = granularity;

    if (extra) {
        for (const [k, v] of Object.entries(extra)) {
            if (v !== undefined && v !== null) params[k] = String(v);
        }
    }
    return params;
}

// -------------------------------------------------------------------
// API calls
// -------------------------------------------------------------------

export async function fetchFilterOptions(): Promise<FilterOptions> {
    const res = await apiClient.get('/mje/filters');
    return res.data.data;
}

export async function fetchLastRefresh(): Promise<{ lastRefresh: string | null }> {
    const res = await apiClient.get('/mje/last-refresh');
    return res.data.data;
}

export async function fetchKPIs(
    filters: MJEFilters,
    granularity: Granularity = 'header'
): Promise<{ summary: KPISummary; byPeriod: PeriodKPI[] }> {
    const res = await apiClient.get('/mje/kpis', { params: buildParams(filters, {}, granularity) });
    return res.data.data;
}

export async function fetchTopAccounts(
    filters: MJEFilters,
    limit = 20,
    metric: 'count' | 'volume' = 'count',
    granularity: Granularity = 'header',
    accountLevel: 3 | 4 | 5 = 4
): Promise<TopAccountRow[]> {
    const res = await apiClient.get('/mje/top-accounts', {
        params: buildParams(filters, { limit, metric, accountLevel }, granularity),
    });
    return res.data.data;
}

export async function fetchAccountTrends(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'week',
    granularity: Granularity = 'header'
): Promise<AccountTrendRow[]> {
    const res = await apiClient.get('/mje/account-trends', {
        params: buildParams(filters, { groupBy }, granularity),
    });
    return res.data.data;
}

export async function fetchRegionBreakdown(
    filters: MJEFilters,
    granularity: Granularity = 'header',
    comparisonPeriods: number = 3
): Promise<{ breakdown: RegionRow[]; byEntryType: RegionByEntryTypeRow[]; byPeriod: RegionByPeriodComparison }> {
    const res = await apiClient.get('/mje/region-breakdown', { 
        params: buildParams(filters, { comparisonPeriods }, granularity) 
    });
    return res.data.data;
}

export async function fetchMJEReclassBucketClassification(
    filters: MJEFilters
): Promise<MJEReclassBucketClassificationResult> {
    const res = await apiClient.get('/mje/reclass-bucket-classification', {
        params: buildParams(filters),
    });
    return res.data.data;
}

export async function fetchUserActivity(
    filters: MJEFilters,
    limit = 20,
    granularity: Granularity = 'header'
): Promise<UserActivityRow[]> {
    const res = await apiClient.get('/mje/user-activity', {
        params: buildParams(filters, { limit }, granularity),
    });
    return res.data.data;
}

export async function fetchUserTrends(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'week',
    limit = 10,
    granularity: Granularity = 'header'
): Promise<UserTrendRow[]> {
    const res = await apiClient.get('/mje/user-trends', {
        params: buildParams(filters, { groupBy, limit }, granularity),
    });
    return res.data.data;
}

export async function fetchEntryTypeTrends(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'week',
    granularity: Granularity = 'header'
): Promise<EntryTypeTrendRow[]> {
    const res = await apiClient.get('/mje/entry-type-trends', {
        params: buildParams(filters, { groupBy }, granularity),
    });
    return res.data.data;
}

export async function fetchRegionDayTrends(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'day',
    granularity: Granularity = 'header'
): Promise<RegionDayTrendRow[]> {
    const res = await apiClient.get('/mje/region-day-trends', {
        params: buildParams(filters, { groupBy }, granularity),
    });
    return res.data.data;
}

export async function fetchHFMProducts(
    filters: MJEFilters,
    granularity: Granularity = 'header'
): Promise<HFMProductRow[]> {
    const res = await apiClient.get('/mje/hfm-products', { params: buildParams(filters, {}, granularity) });
    return res.data.data;
}

export async function fetchCurrencyDistribution(
    filters: MJEFilters,
    granularity: Granularity = 'header'
): Promise<CurrencyRow[]> {
    const res = await apiClient.get('/mje/currency-distribution', { params: buildParams(filters, {}, granularity) });
    return res.data.data;
}

export async function fetchMatrix(
    filters: MJEFilters,
    dimensions: string[] = ['region', 'entryType'],
    limit = 200,
    granularity: Granularity = 'header'
): Promise<MatrixResult> {
    const res = await apiClient.get('/mje/matrix', {
        params: buildParams(filters, { dimensions: dimensions.join(','), limit }, granularity),
    });
    return res.data.data;
}

export async function fetchDepartmentBreakdown(
    filters: MJEFilters,
    limit = 30,
    granularity: Granularity = 'header',
    departmentLevel: 3 | 4 | 5 = 5
): Promise<DepartmentRow[]> {
    const res = await apiClient.get('/mje/departments', {
        params: buildParams(filters, { limit, departmentLevel }, granularity),
    });
    return res.data.data;
}

export async function fetchUserCompanyTrend(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'week',
    limit = 10,
    granularity: Granularity = 'header'
): Promise<UserCompanyTrendRow[]> {
    const res = await apiClient.get('/mje/user-company-trends', {
        params: buildParams(filters, { groupBy, limit }, granularity),
    });
    return res.data.data;
}

export async function fetchDollarThresholdByRegion(
    filters: MJEFilters,
    granularity: Granularity = 'header',
    thresholdColumn: ThresholdColumn = 'net'
): Promise<DollarThresholdRow[]> {
    const res = await apiClient.get('/mje/dollar-thresholds', {
        params: buildParams(filters, { thresholdColumn }, granularity),
    });
    return res.data.data;
}

export async function fetchHRDepartmentBreakdown(
    filters: MJEFilters,
    limit = 30,
    granularity: Granularity = 'header'
): Promise<HRDepartmentBreakdownRow[]> {
    const res = await apiClient.get('/mje/hr-department-breakdown', {
        params: buildParams(filters, { limit }, granularity),
    });
    return res.data.data;
}

// -------------------------------------------------------------------
// Drilldown Data Types & API
// -------------------------------------------------------------------

export interface DrilldownRow {
    id: number;
    journal_entry_header_identifier: string;
    journal_entry_header_name: string;
    journal_entry_batch_name: string;
    poster_id: string;
    poster_name: string;
    gl_posted_date_utc: string;
    accounting_period_year_month: number;
    region: string;
    entry_type: string;
    account: string;
    ledger_name: string;
    company: string;
    company_code: string;
    department_code: string;
    natural_account_code: string;
    analysis_code: string;
    industry_code: string;
    geography_code: string;
    intercompany_code: string;
    business_segment_code: string;
    future2_code: string;
    hfm_product_revenue_short_name: string;   // "Category" — HFM Product Revenue Short Name
    currency: string;
    debit_usd: number;
    credit_usd: number;
    net_usd: number;
    description: string;
    line_count?: number;
    approver_count?: number;
    approver_names?: string;
}

export interface DrilldownResult {
    rows: DrilldownRow[];
    hasMore: boolean;
    nextCursor: number | null;
    /**
     * Total matching row/group count for the current filters, used to compute
     * "Page X of Y". Only populated on the first page of a given filter set
     * (cursor null/0) — `null` on subsequent pages, since the total doesn't
     * change when only the page changes. Callers should cache the last known
     * non-null value across page navigations.
     */
    totalEstimate: number | null;
}

/**
 * Fetch drilldown raw data with offset-based pagination.
 * @param filters - Standard MJE filters
 * @param drilldownField - Dimension being drilled (e.g., 'region', 'account')
 * @param drilldownValue - Value clicked (e.g., 'AMERICAS')
 * @param cursor - Row offset to start from (null or 0 for first page)
 * @param limit - Number of rows to fetch (default 1000)
 * @param granularity - 'header' groups by header name; 'line' shows raw rows
 * @param loadAll - When true, allows a much higher server-side limit ceiling
 *   for the "Load All" option (still capped server-side for safety)
 */
export async function fetchDrilldownData(
    filters: MJEFilters,
    drilldownField?: string,
    drilldownValue?: string,
    cursor?: number | null,
    limit = 1000,
    granularity: Granularity = 'header',
    loadAll = false
): Promise<DrilldownResult> {
    const extraParams: Record<string, any> = { limit };
    if (drilldownField) extraParams.drilldownField = drilldownField;
    if (drilldownValue) extraParams.drilldownValue = drilldownValue;
    if (cursor != null) extraParams.cursor = cursor;
    if (loadAll) extraParams.loadAll = 'true';

    const res = await apiClient.get('/mje/drilldown', {
        params: buildParams(filters, extraParams, granularity),
    });
    return {
        rows: res.data.rows,
        hasMore: res.data.hasMore,
        nextCursor: res.data.nextCursor,
        totalEstimate: res.data.totalEstimate ?? null,
    };
}

// -------------------------------------------------------------------
// Threshold by Company (with Approver Counts)
// -------------------------------------------------------------------

/**
 * Fetch company-level summaries for the threshold table (one row per company).
 */
export async function fetchThresholdByCompany(
    filters: MJEFilters,
    granularity: Granularity = 'header',
): Promise<ThresholdCompanySummaryRow[]> {
    const res = await apiClient.get('/mje/threshold-company', {
        params: buildParams(filters, {}, granularity),
    });
    return res.data.data;
}

/**
 * Fetch bucket-level detail for a specific company (on expand).
 * Returns bucket rows with entry/batch counts, unique posters, and ordered approver lists.
 */
export async function fetchThresholdCompanyBuckets(
    filters: MJEFilters,
    company: string,
    granularity: Granularity = 'header',
    thresholdColumn: ThresholdColumn = 'net'
): Promise<ThresholdCompanyBucketRow[]> {
    const res = await apiClient.get('/mje/threshold-company/buckets', {
        params: buildParams(filters, { company, thresholdColumn }, granularity),
    });
    return res.data.data;
}

/**
 * Fetch region-level summaries for the threshold table (one row per region).
 */
export async function fetchThresholdByRegion(
    filters: MJEFilters,
    granularity: Granularity = 'header',
): Promise<ThresholdRegionSummaryRow[]> {
    const res = await apiClient.get('/mje/threshold-region', {
        params: buildParams(filters, {}, granularity),
    });
    return res.data.data;
}

/**
 * Fetch bucket-level detail for a specific region (on expand).
 */
export async function fetchThresholdRegionBuckets(
    filters: MJEFilters,
    region: string,
    granularity: Granularity = 'header',
    thresholdColumn: ThresholdColumn = 'net'
): Promise<ThresholdCompanyBucketRow[]> {
    const res = await apiClient.get('/mje/threshold-region/buckets', {
        params: buildParams(filters, { region, thresholdColumn }, granularity),
    });
    return res.data.data;
}
