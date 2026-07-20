/**
 * RevPro-GL Filter Panel
 * Collapsible multi-select filter row for the RevPro-GL dashboard & drilldown pages.
 * Mirrors the ATRFilterPanel collapsible pattern.
 */
import React from 'react';
import type { RevProFilters, RevProFilterOptions } from '../../services/revProAnalyticsApi';
import { MultiSelect, fmtPeriod } from './shared';

interface Props {
    filters: RevProFilters;
    options: RevProFilterOptions | null;
    onChange: (filters: RevProFilters) => void;
    onClear: () => void;
}

const RevProFilterPanel: React.FC<Props> = ({ filters, options, onChange, onClear }) => {
    const [expanded, setExpanded] = React.useState(false);
    // groupBy is a display-mode toggle (how records are counted), not a data filter,
    // so it's excluded from the "active filters" badge/reset-all visibility check.
    const activeCount = Object.entries(filters)
        .filter(([key]) => key !== 'groupBy')
        .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : !!v)).length;

    const update = <K extends keyof RevProFilters>(key: K, value: RevProFilters[K]) => {
        const next: RevProFilters = { ...filters };
        const isEmpty = Array.isArray(value) ? value.length === 0 : value === undefined || value === false;
        if (isEmpty) {
            delete next[key];
        } else {
            next[key] = value;
        }
        onChange(next);
    };

    return (
        <div style={{ background: '#ffffff', borderBottom: '1px solid #e5e7eb', position: 'sticky', top: 0, zIndex: 30 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px' }}>
                <button
                    onClick={() => setExpanded((e) => !e)}
                    className="flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-emerald-700"
                >
                    <span>{expanded ? '▲' : '▼'}</span>
                    Filters
                    {activeCount > 0 && (
                        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                            {activeCount}
                        </span>
                    )}
                </button>
                {activeCount > 0 && (
                    <button onClick={onClear} className="text-xs text-red-500 hover:underline font-medium">
                        Reset all
                    </button>
                )}
            </div>
            {expanded && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 px-5 pb-4">
                    <MultiSelect
                        label="Period"
                        options={(options?.periods ?? []).map(String)}
                        selected={filters.period ?? []}
                        onChange={(v) => update('period', v)}
                        formatOption={(p) => fmtPeriod(p)}
                    />
                    <MultiSelect
                        label="Region"
                        options={options?.regions ?? []}
                        selected={filters.region ?? []}
                        onChange={(v) => update('region', v)}
                    />
                    <MultiSelect
                        label="Status"
                        options={options?.statuses ?? []}
                        selected={filters.status ?? []}
                        onChange={(v) => update('status', v)}
                    />
                    <MultiSelect
                        label="Ledger"
                        options={options?.ledgers ?? []}
                        selected={filters.ledger ?? []}
                        onChange={(v) => update('ledger', v)}
                    />
                    <MultiSelect
                        label="Company"
                        options={options?.companies ?? []}
                        selected={filters.company ?? []}
                        onChange={(v) => update('company', v)}
                    />
                    <div>
                        <label className="block text-[11px] text-gray-500 mb-0.5">Count records as</label>
                        <div className="flex rounded-md border border-gray-200 overflow-hidden text-xs">
                            <button
                                type="button"
                                onClick={() => update('groupBy', 'rc_id')}
                                className={`flex-1 px-2 py-1.5 ${filters.groupBy !== 'detail' ? 'bg-emerald-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                            >
                                By RC_ID
                            </button>
                            <button
                                type="button"
                                onClick={() => update('groupBy', 'detail')}
                                className={`flex-1 px-2 py-1.5 border-l border-gray-200 ${filters.groupBy === 'detail' ? 'bg-emerald-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                            >
                                Raw rows
                            </button>
                        </div>
                    </div>
                    <div className="flex items-end pb-1.5">
                        <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={!!filters.outOfBalanceOnly}
                                onChange={(e) => update('outOfBalanceOnly', e.target.checked)}
                                className="accent-emerald-600"
                            />
                            Out-of-balance only
                        </label>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RevProFilterPanel;
