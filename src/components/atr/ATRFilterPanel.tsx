/**
 * ATR Filter Panel
 * Collapsible filter panel for ATR dashboard with multi-select dropdowns
 */

import React, { useEffect, useState, useCallback } from 'react';
import { MultiSelect } from './shared';
import { fetchFilters } from '../../services/atrAnalyticsApi';
import type { ATRFilters, FilterOptions } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
  onChange: (filters: ATRFilters) => void;
}

const ATRFilterPanel: React.FC<Props> = ({ filters, onChange }) => {
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);

  // Load filter options on mount only
  useEffect(() => {
    let cancelled = false;
    const loadOptions = async () => {
      try {
        const result = await fetchFilters();
        if (!cancelled) {
          setOptions(result);
          // Set default period to current if available and not already set
          if (!filters.period?.length && result.periods?.length) {
            const current = result.periods.find((p) => String(p).includes('2025')) || result.periods[0];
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

  const handleClearAll = useCallback(() => {
    onChange({});
  }, [onChange]);

  const activeFilterCount =
    (filters.period?.length || 0) +
    (filters.region?.length || 0) +
    (filters.orgUnit?.length || 0) +
    (filters.status?.length || 0);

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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <MultiSelect
              label="Period"
              options={options?.periods || []}
              selected={filters.period || []}
              onChange={(v) => handleChange('period', v)}
              placeholder="All periods"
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
              options={options?.organizational_units || []}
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
              label="Value Threshold"
              options={options?.value_thresholds || []}
              selected={filters.valueThreshold ? [filters.valueThreshold] : []}
              onChange={(v) => onChange({ ...filters, valueThreshold: v[0] })}
              placeholder="All thresholds"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ATRFilterPanel;
