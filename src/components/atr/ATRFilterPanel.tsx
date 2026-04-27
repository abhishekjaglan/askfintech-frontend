/**
 * ATR Filter Panel
 * Collapsible filter panel for ATR dashboard with source toggle and multi-select dropdowns
 */

import React, { useEffect, useState, useCallback } from 'react';
import { MultiSelect } from './shared';
import { fetchFilterOptions } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ATRFilterOptions } from '../../services/atrAnalyticsApi';
import { useAuthStore } from '../../stores/authStore';
import { useAccessRequestStore } from '../../stores/accessRequestStore';

interface Props {
  filters: ATRFilters;
  onChange: (filters: ATRFilters) => void;
}

const ATRFilterPanel: React.FC<Props> = ({ filters, onChange }) => {
  const [options, setOptions] = useState<ATRFilterOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const hasCatmPermission = useAuthStore(s => (s.user?.permissions ?? []).includes('dashboard:catm'));
  const catmPending = useAccessRequestStore(s => s.pendingPermissions).includes('dashboard:catm');
  const requestAccess = useAccessRequestStore(s => s.requestAccess);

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

  const activeFilterCount =
    (filters.period?.length || 0) +
    (filters.region?.length || 0) +
    (filters.orgUnit?.length || 0) +
    (filters.status?.length || 0) +
    (filters.statusDetailed?.length || 0) +
    (filters.source ? 1 : 0) +
    (filters.rejectionStatus ? 1 : 0) +
    (filters.overdueStatus ? 1 : 0) +
    (filters.valueThreshold ? 1 : 0);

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

  // Format period for display (202601 -> "Jan 2026")
  const formatPeriod = (p: number | string): string => {
    const s = String(p);
    if (s.length !== 6) return s;
    const year = s.slice(0, 4);
    const month = parseInt(s.slice(4, 6), 10);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[month - 1] || ''} ${year}`;
  };

  return (
    <div className="bg-white rounded-lg shadow mb-4">
      {/* Header */}
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <svg
            className={`w-4 h-4 transition-transform ${expanded ? 'rotate-90' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <h3 className="font-semibold text-gray-700">Filters</h3>
          {activeFilterCount > 0 && (
            <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded-full">
              {activeFilterCount} active
            </span>
          )}
        </div>
        {activeFilterCount > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleClearAll();
            }}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Filter Controls */}
      {expanded && (
        <div className="border-t px-4 py-4">
          {/* Source Toggle (Atleos / CATM) */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-700 mb-2">Data Source</label>
            <div className="inline-flex rounded-lg bg-gray-100 p-1">
              <button
                onClick={() => handleSourceChange(undefined)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  !filters.source
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                All
              </button>
              <button
                onClick={() => handleSourceChange('NCR')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  filters.source === 'NCR'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Atleos
              </button>
              {hasCatmPermission ? (
              <button
                onClick={() => handleSourceChange('CATM')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  filters.source === 'CATM'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                CATM
              </button>
              ) : (
              <button
                onClick={() => requestAccess('dashboard:catm')}
                className="px-4 py-2 text-sm font-medium rounded-md transition-colors text-gray-400 hover:bg-gray-50 flex items-center gap-1.5"
                title={catmPending ? 'Access request pending' : 'Request CATM access'}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <span className="text-xs text-amber-600">{catmPending ? 'Pending' : 'CATM'}</span>
              </button>
              )}
            </div>
          </div>

          {/* Primary Filters Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 mb-4">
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
              label="Organizational Unit"
              options={options?.orgUnits || []}
              selected={filters.orgUnit || []}
              onChange={(v) => handleChange('orgUnit', v)}
              placeholder="All org units"
            />
            <MultiSelect
              label="Status"
              options={options?.statuses || []}
              selected={filters.status || []}
              onChange={(v) => handleChange('status', v)}
              placeholder="All statuses"
            />
            <MultiSelect
              label="Status Detailed"
              options={options?.statusesDetailed || []}
              selected={filters.statusDetailed || []}
              onChange={(v) => handleChange('statusDetailed', v)}
              placeholder="All"
            />
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Value Threshold</label>
              <select
                value={filters.valueThreshold || ''}
                onChange={(e) => handleSingleChange('valueThreshold', e.target.value || undefined)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">All thresholds</option>
                <option value="$<10K">$&lt;10K</option>
                <option value="$10K-100K">$10K-100K</option>
                <option value="$>100K">$&gt;100K</option>
              </select>
            </div>
          </div>

          {/* Secondary Filters Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Rejection Status</label>
              <select
                value={filters.rejectionStatus || ''}
                onChange={(e) => handleSingleChange('rejectionStatus', e.target.value || undefined)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">All</option>
                <option value="Rejected">Rejected</option>
                <option value="Not Rejected">Not Rejected</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Overdue Status</label>
              <select
                value={filters.overdueStatus || ''}
                onChange={(e) => handleSingleChange('overdueStatus', e.target.value || undefined)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">All</option>
                <option value="Overdue">Overdue</option>
                <option value="On Time">On Time</option>
              </select>
            </div>
            <MultiSelect
              label="Ledger"
              options={options?.ledgers || []}
              selected={filters.ledger || []}
              onChange={(v) => handleChange('ledger', v)}
              placeholder="All ledgers"
            />
            <MultiSelect
              label="Department"
              options={options?.departments || []}
              selected={filters.department || []}
              onChange={(v) => handleChange('department', v)}
              placeholder="All departments"
            />
            <MultiSelect
              label="Preparer"
              options={options?.preparers || []}
              selected={filters.preparer || []}
              onChange={(v) => handleChange('preparer', v)}
              placeholder="All preparers"
            />
            <MultiSelect
              label="Account Type"
              options={options?.accountTypes || []}
              selected={filters.accountType || []}
              onChange={(v) => handleChange('accountType', v)}
              placeholder="All types"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ATRFilterPanel;
