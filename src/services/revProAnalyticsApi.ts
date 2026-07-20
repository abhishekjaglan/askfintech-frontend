/**
 * RevPro-GL Analytics API Service
 * Typed Axios calls for the RevPro-GL reconciliation analytics dashboard endpoints.
 * Supports multi-select filters (string arrays joined with commas, matching the
 * backend's comma-separated multi-value filter parsing).
 */

import apiClient from './api';

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

/**
 * How duplicate RC_IDs are counted in KPI/chart queries ("visual level" grouping).
 * The raw table stores every CSV row as-is — RC_ID is not unique in the source and
 * duplicates are preserved at load time. This toggle only changes query-time COUNT
 * semantics; amount totals are always row-level regardless of this setting.
 *   - 'rc_id' (default): deduplicated count of distinct reconciliation records.
 *   - 'detail':           every raw row counted, matches the source file exactly.
 */
export type RevProGroupBy = 'detail' | 'rc_id';

export interface RevProFilters {
    period?: string[];
    region?: string[];
    status?: string[];
    ledger?: string[];
    company?: string[];
    outOfBalanceOnly?: boolean;
    groupBy?: RevProGroupBy;
}

export interface RevProKPISummary {
    total_records: number;
    total_amount_usd: number;
    out_of_balance_count: number;
    out_of_balance_amount_usd: number;
    distinct_statuses: number;
    unique_regions: number;
    unique_ledgers: number;
    last_refresh: string | null;
}

export interface RevProStatusRow {
    status: string;
    count: number;
}

export interface RevProStatusByRegionRow {
    region: string;
    status: string;
    count: number;
}

export interface RevProTrendRow {
    period_year_month: number;
    period_name: string;
    status: string;
    count: number;
}

export interface RevProAmountByRegionRow {
    region: string;
    amount_usd: number;
    count: number;
}

export interface RevProAmountByStatusRow {
    status: string;
    amount_usd: number;
    count: number;
}

export interface RevProBalanceVarianceRow {
    region: string;
    variance_count: number;
    variance_amount_usd: number;
}

export interface RevProDrilldownRow {
    id: number;
    rc_id: number | null;
    period_name: string;
    period_year_month: number | null;
    status: string | null;
    region: string;
    ledger_name: string | null;
    company: string | null;
    ledger_currency: string | null;
    revpro_accounted_dr: number | null;
    revpro_accounted_cr: number | null;
    gl_accounted_dr: number | null;
    gl_accounted_cr: number | null;
    balance_variance: number | null;
    record_creation_date: string | null;
    reprocessed_date: string | null;
    reprocess_flag: string | null;
    reprocess_cnt: number | null;
}

export interface RevProDrilldownResult {
    rows: RevProDrilldownRow[];
    total: number;
}

export interface RevProFilterOptions {
    regions: string[];
    statuses: string[];
    ledgers: string[];
    companies: string[];
    periods: number[];
}

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

/**
 * Builds query params from filters.
 * Array filters are joined with commas for the backend to parse.
 */
function buildParams(filters: RevProFilters, extra?: Record<string, string | number>): Record<string, string> {
    const params: Record<string, string> = {};

    if (filters.period?.length) params.period = filters.period.join(',');
    if (filters.region?.length) params.region = filters.region.join(',');
    if (filters.status?.length) params.status = filters.status.join(',');
    if (filters.ledger?.length) params.ledger = filters.ledger.join(',');
    if (filters.company?.length) params.company = filters.company.join(',');
    if (filters.outOfBalanceOnly) params.outOfBalanceOnly = 'true';
    if (filters.groupBy) params.groupBy = filters.groupBy;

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

export async function fetchFilterOptions(): Promise<RevProFilterOptions> {
    const res = await apiClient.get('/revpro/filters');
    return res.data.data;
}

export async function fetchKPIs(filters: RevProFilters): Promise<RevProKPISummary> {
    const res = await apiClient.get('/revpro/kpis', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchStatusDistribution(filters: RevProFilters): Promise<RevProStatusRow[]> {
    const res = await apiClient.get('/revpro/status-distribution', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchStatusByRegion(filters: RevProFilters): Promise<RevProStatusByRegionRow[]> {
    const res = await apiClient.get('/revpro/status-by-region', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchStatusTrends(filters: RevProFilters): Promise<RevProTrendRow[]> {
    const res = await apiClient.get('/revpro/status-trends', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchAmountByRegion(filters: RevProFilters): Promise<RevProAmountByRegionRow[]> {
    const res = await apiClient.get('/revpro/amount-by-region', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchAmountByStatus(filters: RevProFilters): Promise<RevProAmountByStatusRow[]> {
    const res = await apiClient.get('/revpro/amount-by-status', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchBalanceVarianceByRegion(filters: RevProFilters): Promise<RevProBalanceVarianceRow[]> {
    const res = await apiClient.get('/revpro/balance-variance-by-region', { params: buildParams(filters) });
    return res.data.data;
}

export async function fetchDrilldownData(
    filters: RevProFilters,
    offset = 0,
    limit = 100,
): Promise<RevProDrilldownResult> {
    const res = await apiClient.get('/revpro/drilldown', { params: buildParams(filters, { offset, limit }) });
    return res.data.data;
}
