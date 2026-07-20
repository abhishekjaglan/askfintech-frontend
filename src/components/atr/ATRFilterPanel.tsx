/**
 * ATR Filter Panel
 * Collapsible filter panel for ATR dashboard with source toggle and multi-select dropdowns
 */

import React, { useEffect, useState, useCallback } from 'react';
import { MultiSelect } from './shared';
import { fetchFilterOptions } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ATRFilterOptions } from '../../services/atrAnalyticsApi';
import { useFeatureGate } from '../../hooks/useFeatureGate';
import { PERMISSIONS } from '../../shared/permissions';

interface Props {
  filters: ATRFilters;
  onChange: (filters: ATRFilters) => void;
}

const ATRFilterPanel: React.FC<Props> = ({ filters, onChange }) => {
  const [options, setOptions] = useState<ATRFilterOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const { hasAccess: hasCatmPermission, isPending: catmPending, requestAccess } = useFeatureGate(PERMISSIONS.DASHBOARD.ATR);

  // If user lost CATM permission while source is CATM, reset to All
  useEffect(() => {
    if (filters.source === 'CATM' && !hasCatmPermission) {
      onChange({ ...filters, source: undefined });
    }
  }, [filters, hasCatmPermission, onChange]);

  // Load filter options on mount only
  useEffect(() => {
    let cancelled = false;
    const loadOptions = async () => {
      try {
        const result = await fetchFilterOptions();
        if (!cancelled) {
          setOptions(result);
          // Set default period to current if available and not already set
          if (!filters.period?.length && result.periods?.length) {
            const currentYear = new Date().getFullYear();
            const current = result.periods.find((p) => String(p).startsWith(String(currentYear))) || result.periods[0];
            if (current) {
              onChange({ ...filters, period: [String(current)] });
            }
          }
        }
      } catch (err) {
        console.error('Failed to load filter options:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadOptions();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = useCallback(
    (key: keyof ATRFilters, values: string[]) => {
      onChange({ ...filters, [key]: values.length > 0 ? values : undefined });
    },
    [filters, onChange]
  );

  const handleSourceChange = useCallback(
    (source: 'NCR' | 'CATM' | undefined) => {
      onChange({ ...filters, source });
    },
    [filters, onChange]
  );

  const handleSingleChange = useCallback(
    (key: keyof ATRFilters, value: string | undefined) => {
      onChange({ ...filters, [key]: value });
    },
    [filters, onChange]
  );

  const handleClearAll = useCallback(() => {
    onChange({});
  }, [onChange]);

  // Format period for display (202601 -> "Jan 2026")
  function formatPeriod(p: number | string): string {
    const s = String(p);
    if (s.length !== 6) return s;
    const year = s.slice(0, 4);
    const month = parseInt(s.slice(4, 6), 10);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[month - 1] || ''} ${year}`;
  }

  const activeFilterCount =
    (filters.period?.length || 0) +
    (filters.region?.length || 0) +
    (filters.orgUnit?.length || 0) +
    (filters.status?.length || 0) +
    (filters.statusDetailed?.length || 0) +
    (filters.source ? 1 : 0) +
    (filters.rejectionStatus ? 1 : 0) +
    (filters.overdueStatus ? 1 : 0) +
    (filters.valueThreshold ? 1 : 0) +
    (filters.riskRating?.length || 0);

  const activeFilterChips = (() => {
    const chips: Array<{ key: string; label: string; onClear: () => void }> = [];
    const addMultiChip = (
      key: keyof ATRFilters,
      label: string,
      values: string[] | undefined,
      formatter?: (value: string) => string,
    ) => {
      if (!values || values.length === 0) return;
      const preview = values.length === 1
        ? (formatter ? formatter(values[0]!) : values[0]!)
        : `${values.length} selected`;
      chips.push({
        key: String(key),
        label: `${label}: ${preview}`,
        onClear: () => handleChange(key, []),
      });
    };
    const addSingleChip = (
      key: keyof ATRFilters,
      label: string,
      value: string | undefined,
    ) => {
      if (!value) return;
      chips.push({
        key: String(key),
        label: `${label}: ${value}`,
        onClear: () => handleSingleChange(key, undefined),
      });
    };

    addMultiChip('period', 'Period', filters.period, (value) => formatPeriod(value));
    addMultiChip('region', 'Region', filters.region);
    addMultiChip('orgUnit', 'Org Unit', filters.orgUnit);
    addMultiChip('status', 'Status', filters.status);
    addMultiChip('statusDetailed', 'Status Detailed', filters.statusDetailed);
    addMultiChip('riskRating', 'Risk Rating', filters.riskRating);
    addMultiChip('ledger', 'Ledger', filters.ledger);
    addMultiChip('department', 'Department', filters.department);
    addMultiChip('preparer', 'Preparer', filters.preparer);
    addMultiChip('accountType', 'Account Type', filters.accountType);
    addSingleChip('valueThreshold', 'Value', filters.valueThreshold);
    addSingleChip('rejectionStatus', 'Rejection', filters.rejectionStatus);
    addSingleChip('overdueStatus', 'Overdue', filters.overdueStatus);

    if (filters.source) {
      chips.push({
        key: 'source',
        label: `Source: ${filters.source === 'NCR' ? 'Atleos' : 'CATM'}`,
        onClear: () => handleSourceChange(undefined),
      });
    }

    return chips;
  })();

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-4 mb-4">
        <div className="flex items-center justify-center text-gray-500">
          <svg className="animate-spin h-5 w-5 mr-2" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Loading filters...
        </div>
      </div>
    );
  }

  return (
    <div className="sticky top-16 z-30 rounded-xl border border-gray-200/70 bg-white/95 backdrop-blur-sm shadow-sm mb-4 overflow-visible">
      <div className="flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-slate-50/80 to-white border-b border-gray-100/80">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="atr-dashboard-filters-panel"
          onClick={() => setExpanded(!expanded)}
          className="flex-1 flex items-center gap-2 text-left group"
        >
          <svg
            className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-gray-700">Filters</h3>
            {activeFilterCount > 0 && (
              <span className="bg-teal-50 text-teal-700 text-[11px] font-medium px-2 py-0.5 rounded-full border border-teal-200">
                {activeFilterCount}
              </span>
            )}
          </div>
          <span className="ml-auto text-[11px] text-gray-500 group-hover:text-gray-700">
            {expanded ? 'Hide' : 'Show'}
          </span>
        </button>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="text-[11px] px-2 py-0.5 rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            Reset all
          </button>
        )}
      </div>

      {expanded && (
        <div id="atr-dashboard-filters-panel" className="px-2.5 py-2 space-y-2">
          <div className="rounded-lg border border-gray-200 bg-slate-50/70 px-2.5 py-1.5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">Source</span>
              <div className="inline-flex rounded-lg bg-gray-100/80 p-0.5">
                <button
                  onClick={() => handleSourceChange(undefined)}
                  className={`px-2.5 py-0.5 text-[11px] font-medium rounded-md transition-all duration-150 ${
                    !filters.source
                      ? 'bg-white text-teal-700 shadow-sm ring-1 ring-gray-200'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => handleSourceChange('NCR')}
                  className={`px-2.5 py-0.5 text-[11px] font-medium rounded-md transition-all duration-150 ${
                    filters.source === 'NCR'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Atleos
                </button>
                {hasCatmPermission ? (
                  <button
                    onClick={() => handleSourceChange('CATM')}
                    className={`px-2.5 py-0.5 text-[11px] font-medium rounded-md transition-all duration-150 ${
                      filters.source === 'CATM'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    CATM
                  </button>
                ) : (
                  <button
                    onClick={() => requestAccess('dashboard:atr')}
                    className="px-2.5 py-0.5 text-[11px] font-medium rounded-md text-gray-400 hover:bg-gray-50 flex items-center gap-1"
                    title={catmPending ? 'Access request pending' : 'Request CATM access'}
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <span className="text-[10px] text-amber-600">{catmPending ? 'Pending' : 'CATM'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-8 gap-1.5">
            <MultiSelect
              label="Period"
              options={(options?.periods || []).map(p => String(p))}
              selected={filters.period || []}
              onChange={(v) => handleChange('period', v)}
              placeholder="All periods"
              formatOption={formatPeriod}
            />
            <MultiSelect
              label="Region"
              options={options?.regions || []}
              selected={filters.region || []}
              onChange={(v) => handleChange('region', v)}
              placeholder="All regions"
            />
            <MultiSelect
              label="Org Unit"
              options={options?.orgUnits || []}
              selected={filters.orgUnit || []}
              onChange={(v) => handleChange('orgUnit', v)}
              placeholder="All"
            />
            <MultiSelect
              label="Status"
              options={options?.statuses || []}
              selected={filters.status || []}
              onChange={(v) => handleChange('status', v)}
              placeholder="All"
            />
            <MultiSelect
              label="Status Detailed"
              options={options?.statusesDetailed || []}
              selected={filters.statusDetailed || []}
              onChange={(v) => handleChange('statusDetailed', v)}
              placeholder="All"
            />
            <MultiSelect
              label="Risk Rating (ATR4)"
              options={options?.riskRatings || []}
              selected={filters.riskRating || []}
              onChange={(v) => handleChange('riskRating', v)}
              placeholder="All"
            />
            <MultiSelect
              label="Value Threshold"
              options={['$<10K', '$10K-100K', '$>100K']}
              selected={filters.valueThreshold ? [filters.valueThreshold] : []}
              onChange={(v) => handleSingleChange('valueThreshold', v[0] || undefined)}
              placeholder="All"
            />
            <MultiSelect
              label="Rejection Status"
              options={['Rejected', 'Not Rejected']}
              selected={filters.rejectionStatus ? [filters.rejectionStatus] : []}
              onChange={(v) => handleSingleChange('rejectionStatus', v[0] || undefined)}
              placeholder="All"
            />
            <MultiSelect
              label="Overdue Status"
              options={['Overdue', 'On Time']}
              selected={filters.overdueStatus ? [filters.overdueStatus] : []}
              onChange={(v) => handleSingleChange('overdueStatus', v[0] || undefined)}
              placeholder="All"
            />
            <MultiSelect
              label="Ledger"
              options={options?.ledgers || []}
              selected={filters.ledger || []}
              onChange={(v) => handleChange('ledger', v)}
              placeholder="All"
            />
            <MultiSelect
              label="Department"
              options={options?.departments || []}
              selected={filters.department || []}
              onChange={(v) => handleChange('department', v)}
              placeholder="All"
            />
            <MultiSelect
              label="Preparer"
              options={options?.preparers || []}
              selected={filters.preparer || []}
              onChange={(v) => handleChange('preparer', v)}
              placeholder="All"
            />
            <MultiSelect
              label="Account Type"
              options={options?.accountTypes || []}
              selected={filters.accountType || []}
              onChange={(v) => handleChange('accountType', v)}
              placeholder="All"
            />
          </div>

          {activeFilterChips.length > 0 && (
            <div className="pt-1.5 border-t border-gray-100">
              <div className="text-[11px] text-gray-500 mb-1">Active filters (click to clear)</div>
              <div className="flex flex-wrap gap-1.5">
                {activeFilterChips.map((chip) => (
                  <button
                    type="button"
                    key={chip.key}
                    onClick={chip.onClear}
                    className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors"
                    title="Click to clear this filter"
                  >
                    {chip.label}
                    <span className="text-teal-500">×</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!expanded && activeFilterChips.length > 0 && (
        <div className="px-3.5 pb-2">
          <div className="flex flex-wrap gap-1.5">
            {activeFilterChips.slice(0, 3).map((chip) => (
              <button
                type="button"
                key={chip.key}
                onClick={chip.onClear}
                className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors"
                title="Click to clear this filter"
              >
                {chip.label}
                <span className="text-teal-500">×</span>
              </button>
            ))}
            {activeFilterChips.length > 3 && (
              <span className="inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-gray-200 bg-gray-50 text-gray-500">
                +{activeFilterChips.length - 3} more
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ATRFilterPanel;
