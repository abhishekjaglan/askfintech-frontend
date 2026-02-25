/**
 * MJE Analytics API Service
 * Typed Axios calls for the MJE analytics dashboard endpoints.
 */

import apiClient from './api';

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

export interface MJEFilters {
    dateFrom?: string;
    dateTo?: string;
    region?: string;
    entryType?: string;
    userId?: string;
    currency?: string;
    account?: string;
    hfmProduct?: string;
}

export interface KPISummary {
    total_entries: number;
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
    entry_count: number;
    usd_volume: number;
    unique_users: number;
    unique_accounts: number;
}

export interface TopAccountRow {
    account: string;
    entry_count: number;
    usd_volume: number;
    total_debits: number;
    total_credits: number;
    unique_users: number;
    unique_regions: number;
}

export interface AccountTrendRow {
    period: string;
    account: string;
    entry_count: number;
    usd_volume: number;
}

export interface RegionRow {
    region: string;
    entry_count: number;
    usd_volume: number;
    unique_users: number;
    unique_accounts: number;
    unique_entry_types: number;
}

export interface RegionByEntryTypeRow {
    region: string;
    entry_type: string;
    entry_count: number;
    usd_volume: number;
}

export interface UserActivityRow {
    user_id: string;
    entry_count: number;
    usd_volume: number;
    unique_accounts: number;
    unique_regions: number;
    unique_entry_types: number;
    active_periods: number;
}

export interface UserTrendRow {
    period: string;
    user_id: string;
    entry_count: number;
    usd_volume: number;
}

export interface EntryTypeTrendRow {
    period: string;
    entry_type: string;
    entry_count: number;
    usd_volume: number;
}

export interface HFMProductRow {
    hfm_product: string;
    entry_count: number;
    usd_volume: number;
    unique_users: number;
    unique_regions: number;
}

export interface CurrencyRow {
    currency: string;
    entry_count: number;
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
    dateRange: { min_date: string | null; max_date: string | null };
    departments: string[];
}

export interface DepartmentRow {
    department: string;
    entry_count: number;
    usd_volume: number;
    unique_users: number;
    unique_regions: number;
}

export interface UserCompanyTrendRow {
    period: string;
    user_id: string;
    company_name: string;
    entry_count: number;
}

export interface DollarThresholdRow {
    region: string;
    dollar_bucket: string;
    entry_count: number;
}

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

function buildParams(filters: MJEFilters, extra?: Record<string, any>): Record<string, string> {
    const params: Record<string, string> = {};
    if (filters.dateFrom) params.dateFrom = filters.dateFrom;
    if (filters.dateTo) params.dateTo = filters.dateTo;
    if (filters.region) params.region = filters.region;
    if (filters.entryType) params.entryType = filters.entryType;
    if (filters.userId) params.userId = filters.userId;
    if (filters.currency) params.currency = filters.currency;
    if (filters.account) params.account = filters.account;
    if (filters.hfmProduct) params.hfmProduct = filters.hfmProduct;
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

export async function fetchKPIs(filters: MJEFilters): Promise<{ summary: KPISummary; byPeriod: PeriodKPI[] }> {
    const res = await apiClient.get('/mje/kpis', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchTopAccounts(
    filters: MJEFilters,
    limit = 20,
    metric: 'count' | 'volume' = 'count'
): Promise<TopAccountRow[]> {
    const res = await apiClient.get('/mje/top-accounts', {
        params: buildParams(filters, { limit, metric }),
    });
    return res.data.data;
}

export async function fetchAccountTrends(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'week'
): Promise<AccountTrendRow[]> {
    const res = await apiClient.get('/mje/account-trends', {
        params: buildParams(filters, { groupBy }),
    });
    return res.data.data;
}

export async function fetchRegionBreakdown(
    filters: MJEFilters
): Promise<{ breakdown: RegionRow[]; byEntryType: RegionByEntryTypeRow[] }> {
    const res = await apiClient.get('/mje/region-breakdown', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchUserActivity(filters: MJEFilters, limit = 20): Promise<UserActivityRow[]> {
    const res = await apiClient.get('/mje/user-activity', {
        params: buildParams(filters, { limit }),
    });
    return res.data.data;
}

export async function fetchUserTrends(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'week',
    limit = 10
): Promise<UserTrendRow[]> {
    const res = await apiClient.get('/mje/user-trends', {
        params: buildParams(filters, { groupBy, limit }),
    });
    return res.data.data;
}

export async function fetchEntryTypeTrends(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'week'
): Promise<EntryTypeTrendRow[]> {
    const res = await apiClient.get('/mje/entry-type-trends', {
        params: buildParams(filters, { groupBy }),
    });
    return res.data.data;
}

export async function fetchHFMProducts(filters: MJEFilters): Promise<HFMProductRow[]> {
    const res = await apiClient.get('/mje/hfm-products', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchCurrencyDistribution(filters: MJEFilters): Promise<CurrencyRow[]> {
    const res = await apiClient.get('/mje/currency-distribution', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchMatrix(
    filters: MJEFilters,
    dimensions: string[] = ['region', 'entryType'],
    limit = 200
): Promise<MatrixResult> {
    const res = await apiClient.get('/mje/matrix', {
        params: buildParams(filters, { dimensions: dimensions.join(','), limit }),
    });
    return res.data.data;
}

export async function fetchDepartmentBreakdown(
    filters: MJEFilters,
    limit = 30
): Promise<DepartmentRow[]> {
    const res = await apiClient.get('/mje/departments', {
        params: buildParams(filters, { limit }),
    });
    return res.data.data;
}

export async function fetchUserCompanyTrend(
    filters: MJEFilters,
    groupBy: 'day' | 'week' | 'month' = 'week',
    limit = 10
): Promise<UserCompanyTrendRow[]> {
    const res = await apiClient.get('/mje/user-company-trends', {
        params: buildParams(filters, { groupBy, limit }),
    });
    return res.data.data;
}

export async function fetchDollarThresholdByRegion(
    filters: MJEFilters
): Promise<DollarThresholdRow[]> {
    const res = await apiClient.get('/mje/dollar-thresholds', {
        params: buildParams(filters),
    });
    return res.data.data;
}
