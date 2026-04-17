/**
 * Shared MJE filter dropdowns — used by both MJEDashboard and MJEDrilldown.
 * Changes here automatically apply to both pages.
 */
import React, { useState, useRef, useEffect } from 'react';
import type { MJEFilters, FilterOptions, RegionSource } from '../../services/mjeAnalyticsApi';

// -------------------------------------------------------------------
// Shared input style
// -------------------------------------------------------------------
const inputStyle: React.CSSProperties = {
    padding: '7px 12px', borderRadius: 8, border: '1px solid #d1d5db',
    background: '#ffffff', fontSize: 12, color: '#374151', outline: 'none', minWidth: 110,
    transition: 'border-color 0.15s, box-shadow 0.15s',
};

// -------------------------------------------------------------------
// MultiSelect component (exported for reuse)
// -------------------------------------------------------------------
export interface MultiSelectProps {
    label: string;
    options: string[];
    selected: string[];
    onChange: (v: string[]) => void;
    formatOption?: (o: string) => string;
}

export const MultiSelect: React.FC<MultiSelectProps> = ({ label, options, selected, onChange, formatOption = (o) => o }) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const ref = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
                setSearch('');
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    useEffect(() => {
        if (open && searchRef.current) searchRef.current.focus();
    }, [open]);

    const toggle = (val: string) => {
        onChange(
            selected.includes(val)
                ? selected.filter(v => v !== val)
                : [...selected, val],
        );
    };

    const filtered = search
        ? options.filter(o => formatOption(o).toLowerCase().includes(search.toLowerCase()))
        : options;

    return (
        <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
            <button
                onClick={() => setOpen(o => !o)}
                style={{
                    ...inputStyle,
                    display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
                    background: selected.length ? '#eef2ff' : '#ffffff',
                    borderColor: selected.length ? '#6366f1' : '#d1d5db',
                }}
            >
                {label}
                {selected.length > 0 && (
                    <span style={{
                        background: '#6366f1', color: '#fff', borderRadius: 10,
                        padding: '0 7px', fontSize: 10, fontWeight: 700, lineHeight: '18px',
                    }}>{selected.length}</span>
                )}
                <span style={{ marginLeft: 4, fontSize: 10, color: '#94a3b8' }}>▾</span>
            </button>

            {open && (
                <div style={{
                    position: 'absolute', top: '100%', left: 0, zIndex: 100,
                    background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.12)', minWidth: 220, marginTop: 4,
                    display: 'flex', flexDirection: 'column',
                }}>
                    <div style={{ padding: '8px 10px 6px', borderBottom: '1px solid #f1f5f9', flexShrink: 0 }}>
                        <input
                            ref={searchRef}
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search…"
                            style={{
                                width: '100%', boxSizing: 'border-box',
                                padding: '5px 10px', borderRadius: 6, border: '1px solid #e2e8f0',
                                fontSize: 12, color: '#374151', outline: 'none', background: '#f8fafc',
                            }}
                            onKeyDown={e => e.stopPropagation()}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: 8, padding: '4px 14px 6px', borderBottom: '1px solid #f1f5f9', flexShrink: 0 }}>
                        <button onClick={() => onChange([...options])}
                            style={{ fontSize: 11, color: '#2563eb', cursor: 'pointer', background: 'none', border: 'none', fontWeight: 600 }}>
                            All
                        </button>
                        {search && filtered.length > 0 && (
                            <button onClick={() => {
                                const extra = filtered.filter(o => !selected.includes(o));
                                if (extra.length > 0) onChange([...selected, ...extra]);
                            }}
                                style={{ fontSize: 11, color: '#0284c7', cursor: 'pointer', background: 'none', border: 'none', fontWeight: 600 }}>
                                +Visible
                            </button>
                        )}
                        <button onClick={() => onChange([])}
                            style={{ fontSize: 11, color: '#ef4444', cursor: 'pointer', background: 'none', border: 'none', fontWeight: 600 }}>
                            Clear
                        </button>
                    </div>
                    <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                        {filtered.map(opt => (
                            <label key={opt} style={{
                                display: 'flex', alignItems: 'center', gap: 8, padding: '5px 14px',
                                cursor: 'pointer', fontSize: 12, color: '#334155',
                                background: selected.includes(opt) ? '#f0f4ff' : 'transparent',
                                transition: 'background 0.1s',
                            }}
                            onMouseEnter={e => { if (!selected.includes(opt)) (e.currentTarget as HTMLLabelElement).style.background = '#f8fafc'; }}
                            onMouseLeave={e => { if (!selected.includes(opt)) (e.currentTarget as HTMLLabelElement).style.background = 'transparent'; }}
                            >
                                <input
                                    type="checkbox"
                                    checked={selected.includes(opt)}
                                    onChange={() => toggle(opt)}
                                    style={{ accentColor: '#6366f1' }}
                                />
                                <span style={{ fontWeight: selected.includes(opt) ? 600 : 400 }}>{formatOption(opt)}</span>
                            </label>
                        ))}
                        {filtered.length === 0 && (
                            <div style={{ padding: '12px 14px', color: '#94a3b8', fontSize: 12, fontStyle: 'italic' }}>
                                {search ? `No results for "${search}"` : 'No options'}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

// -------------------------------------------------------------------
// MJEFilterDropdowns — renders all the shared filter dropdowns
// -------------------------------------------------------------------

interface DataBasedOptions {
    posterIds?: string[];
    periods?: string[];
    regions?: string[];
    entryTypes?: string[];
    currencies?: string[];
    ledgers?: string[];
}

export interface MJEFilterDropdownsProps {
    filters: MJEFilters;
    filterOptions: FilterOptions | null;
    updateArrayFilter: (key: keyof MJEFilters, value: string[]) => void;
    /** Available periods after year filtering logic */
    availablePeriods: string[];
    /** Available ledger names after ledger-type filtering logic */
    availableLedgerNames: string[];
    /** Handler for year change (may auto-fill periods) */
    onYearChange: (v: string[]) => void;
    /** Handler for ledger type change (may filter ledger names) */
    onLedgerTypeChange: (v: string[]) => void;
    /** Fallback options from loaded data (drilldown only) */
    dataBasedOptions?: DataBasedOptions;
    /** Current region source toggle value */
    regionSource?: RegionSource;
}

const MJEFilterDropdowns: React.FC<MJEFilterDropdownsProps> = ({
    filters,
    filterOptions,
    updateArrayFilter,
    availablePeriods,
    availableLedgerNames,
    onYearChange,
    onLedgerTypeChange,
    dataBasedOptions,
    regionSource = 'company',
}) => {
    // Switch region options based on regionSource toggle
    const regionOptions = regionSource === 'ledger'
        ? (filterOptions?.ledgerBasedRegions ?? dataBasedOptions?.regions ?? [])
        : (filterOptions?.regions ?? dataBasedOptions?.regions ?? []);
    return (
        <>
            <MultiSelect
                label="Created By"
                options={filterOptions?.posterIds?.map(p => p.id) ?? dataBasedOptions?.posterIds ?? []}
                selected={(filters.userId as string[]) ?? []}
                onChange={v => updateArrayFilter('userId', v)}
                formatOption={id => {
                    const match = filterOptions?.posterIds?.find(p => p.id === id);
                    return match ? `${match.name} (${match.id})` : id;
                }}
            />
            <MultiSelect
                label="Accounting Period"
                options={availablePeriods.length > 0 ? availablePeriods : (dataBasedOptions?.periods ?? [])}
                selected={(filters.period as string[]) ?? []}
                onChange={v => updateArrayFilter('period', v)}
            />
            <MultiSelect
                label="Financial Year"
                options={(filterOptions?.years ?? []).map(String)}
                selected={(filters.year as string[]) ?? []}
                onChange={onYearChange}
            />
            <MultiSelect
                label="Region"
                options={regionOptions}
                selected={(filters.region as string[]) ?? []}
                onChange={v => updateArrayFilter('region', v)}
            />
            <MultiSelect
                label="Account Type"
                options={filterOptions?.entryTypes ?? dataBasedOptions?.entryTypes ?? []}
                selected={(filters.entryType as string[]) ?? []}
                onChange={v => updateArrayFilter('entryType', v)}
            />
            <MultiSelect
                label="Currency"
                options={filterOptions?.currencies ?? dataBasedOptions?.currencies ?? []}
                selected={(filters.currency as string[]) ?? []}
                onChange={v => updateArrayFilter('currency', v)}
            />
            <MultiSelect
                label="Category Type"
                options={filterOptions?.hfmProducts ?? []}
                selected={(filters.hfmProduct as string[]) ?? []}
                onChange={v => updateArrayFilter('hfmProduct', v)}
            />
            <MultiSelect
                label="Ledger Type"
                options={filterOptions?.ledgerTypes ?? []}
                selected={(filters.ledgerType as string[]) ?? []}
                onChange={onLedgerTypeChange}
            />
            <MultiSelect
                label="Ledger Name"
                options={availableLedgerNames.length > 0 ? availableLedgerNames : (dataBasedOptions?.ledgers ?? [])}
                selected={(filters.ledgerName as string[]) ?? []}
                onChange={v => updateArrayFilter('ledgerName', v)}
            />
            <MultiSelect
                label="Department"
                options={filterOptions?.hrDepartments ?? []}
                selected={(filters.hrDepartment as string[]) ?? []}
                onChange={v => updateArrayFilter('hrDepartment', v)}
            />
        </>
    );
};

export default MJEFilterDropdowns;
