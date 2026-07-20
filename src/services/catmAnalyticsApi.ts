/**
 * CATM Analytics API Service
 * Typed Axios calls for the CATM analytics dashboard endpoints.
 * Mirrors MJE analytics API but calls /catm/ endpoints for Oracle ERP data.
 */

import apiClient from './api';

// -------------------------------------------------------------------
// Types (reuse compatible types from MJE where possible)
// -------------------------------------------------------------------

export type Granularity = 'header' | 'line' | 'batch';

export type ThresholdColumn = 'net' | 'debit' | 'credit' | 'smart';

export interface CATMFilters {
    dateFrom?: string;
    dateTo?: string;
    ledgerName?: string[];
    ledgerCurrency?: string[];
    jeSource?: string[];
    jeCategory?: string[];
    segment1?: string[];  // Company code
    segment3?: string[];  // Natural account
    actType?: string[];   // Account type (E, A, L)
    createdBy?: string[];
    period?: string[];    // accounting_period (YYYYMM)
    periodName?: string[];
    periodYear?: string[];
    includeReversals?: string;
}

export interface CATMKPISummary {
    total_journals: number;
    total_accounted_dr: number;
    total_accounted_cr: number;
    net_amount: number;
    unique_users: number;
    unique_ledgers: number;
    unique_sources: number;
}

export interface CATMPeriodKPI {
    period: number;
    journal_count: number;
    accounted_dr: number;
    accounted_cr: number;
    unique_users: number;
}

export interface CATMSourceRow {
    source: string;
    journal_count: number;
    accounted_dr: number;
    accounted_cr: number;
}

export interface CATMSegmentRow {
    segment: string;
    segment_value: string;
    journal_count: number;
    accounted_dr: number;
    accounted_cr: number;
}

export interface CATMUserActivityRow {
    user_id: string;
    email: string;
    employee_name: string | null;
    employee_type: string | null;
    hr_department: string | null;
    journal_count: number;
    accounted_dr: number;
    accounted_cr: number;
    unique_ledgers: number;
    unique_segments: number;
    active_periods: number;
}

export interface CATMUserTrendRow {
    period: number;
    user_id: string;
    journal_count: number;
    accounted_dr: number;
    accounted_cr: number;
    employee_name: string | null;
    hr_department: string | null;
}

export interface CATMDepartmentRow {
    department: string;
    user_count: number;
    total_journals: number;
    total_dr: number;
    total_cr: number;
    unique_ledgers: number;
    active_periods: number;
}

export interface CATMEntryTypeTrendRow {
    period: number;
    entry_type: string;
    journal_count: number;
    accounted_dr: number;
    accounted_cr: number;
}

export interface CATMLedgerTrendRow {
    period: number;
    ledger_name: string;
    journal_count: number;
    accounted_dr: number;
    accounted_cr: number;
}

export interface CATMFilterOptions {
    ledgerNames: string[];
    ledgerCurrencies: string[];
    jeSources: string[];
    jeCategories: string[];
    segment1Values: string[];
    segment3Values: string[];
    actTypes: string[];
    periods: number[];
    periodNames: string[];
    periodYears: number[];
    posterIds: string[];
}

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

function buildParams(
    filters: CATMFilters,
    extra?: Record<string, string | number | boolean | undefined>,
    granularity?: Granularity
): Record<string, string> {
    const params: Record<string, string> = {};

    if (filters.dateFrom) params.dateFrom = filters.dateFrom;
    if (filters.dateTo) params.dateTo = filters.dateTo;
    if (filters.ledgerName?.length) params.ledgerName = filters.ledgerName.join('|');
    if (filters.ledgerCurrency?.length) params.ledgerCurrency = filters.ledgerCurrency.join('|');
    if (filters.jeSource?.length) params.jeSource = filters.jeSource.join('|');
    if (filters.jeCategory?.length) params.jeCategory = filters.jeCategory.join('|');
    if (filters.segment1?.length) params.segment1 = filters.segment1.join('|');
    if (filters.segment3?.length) params.segment3 = filters.segment3.join('|');
    if (filters.actType?.length) params.actType = filters.actType.join('|');
    if (filters.createdBy?.length) params.createdBy = filters.createdBy.join('|');
    if (filters.period?.length) params.period = filters.period.join('|');
    if (filters.periodName?.length) params.periodName = filters.periodName.join('|');
    if (filters.periodYear?.length) params.periodYear = filters.periodYear.join('|');
    if (filters.includeReversals) params.includeReversals = filters.includeReversals;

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

export async function fetchCATMFilterOptions(): Promise<CATMFilterOptions> {
    const res = await apiClient.get('/catm/filters');
    return res.data.data;
}

export async function fetchCATMLastRefresh(): Promise<{ lastRefresh: string | null }> {
    const res = await apiClient.get('/catm/last-refresh');
    return res.data.data;
}

export async function fetchCATMKPIs(
    filters: CATMFilters,
    granularity: Granularity = 'header'
): Promise<{ summary: CATMKPISummary; byPeriod: CATMPeriodKPI[] }> {
    const res = await apiClient.get('/catm/kpis', { params: buildParams(filters, {}, granularity) });
    return res.data.data;
}

export async function fetchCATMSourceBreakdown(
    filters: CATMFilters,
    granularity: Granularity = 'header'
): Promise<CATMSourceRow[]> {
    const res = await apiClient.get('/catm/source-breakdown', {
        params: buildParams(filters, {}, granularity),
    });
    return res.data.data;
}

export async function fetchCATMSegmentBreakdown(
    filters: CATMFilters,
    segmentNumber: 1 | 3 = 1,
    granularity: Granularity = 'header'
): Promise<CATMSegmentRow[]> {
    const res = await apiClient.get('/catm/segment-breakdown', {
        params: buildParams(filters, { segmentNumber }, granularity),
    });
    return res.data.data;
}

export async function fetchCATMUserActivity(
    filters: CATMFilters,
    limit = 50,
    granularity: Granularity = 'header'
): Promise<CATMUserActivityRow[]> {
    const res = await apiClient.get('/catm/user-activity', {
        params: buildParams(filters, { limit }, granularity),
    });
    return res.data.data;
}

export async function fetchCATMAccountTypes(
    filters: CATMFilters,
    granularity: Granularity = 'header'
): Promise<{ actType: string; journal_count: number; accounted_dr: number; accounted_cr: number }[]> {
    const res = await apiClient.get('/catm/account-types', {
        params: buildParams(filters, {}, granularity),
    });
    return res.data.data;
}

export async function fetchCATMUserTrends(
    filters: CATMFilters,
    limit = 10,
    granularity: Granularity = 'header'
): Promise<CATMUserTrendRow[]> {
    const res = await apiClient.get('/catm/user-trends', {
        params: buildParams(filters, { limit }, granularity),
    });
    return res.data.data;
}

export async function fetchCATMDepartmentBreakdown(
    filters: CATMFilters,
    granularity: Granularity = 'header'
): Promise<CATMDepartmentRow[]> {
    const res = await apiClient.get('/catm/hr-department-breakdown', {
        params: buildParams(filters, {}, granularity),
    });
    return res.data.data;
}

export async function fetchCATMEntryTypeTrends(
    filters: CATMFilters,
    granularity: Granularity = 'header'
): Promise<CATMEntryTypeTrendRow[]> {
    const res = await apiClient.get('/catm/entry-type-trends', {
        params: buildParams(filters, {}, granularity),
    });
    return res.data.data;
}

export async function fetchCATMLedgerTrends(
    filters: CATMFilters,
    granularity: Granularity = 'header'
): Promise<CATMLedgerTrendRow[]> {
    const res = await apiClient.get('/catm/ledger-trends', {
        params: buildParams(filters, {}, granularity),
    });
    return res.data.data;
}
