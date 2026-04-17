/**
 * CATM Filter Dropdowns — renders filter dropdowns specific to CATM data.
 * Uses the same MultiSelect component as MJE but with CATM-specific fields
 * (ledger, source, category, segments, account type, etc.).
 */
import React, { useMemo } from 'react';
import type { CATMFilters, CATMFilterOptions } from '../../services/catmAnalyticsApi';
import { MultiSelect } from '../mje/MJEFilterDropdowns';

export interface CATMFilterDropdownsProps {
    filters: CATMFilters;
    filterOptions: CATMFilterOptions | null;
    updateArrayFilter: (key: keyof CATMFilters, value: string[]) => void;
    onPeriodYearChange: (v: string[]) => void;
}

const CATMFilterDropdowns: React.FC<CATMFilterDropdownsProps> = ({
    filters,
    filterOptions,
    updateArrayFilter,
    onPeriodYearChange,
}) => {
    // Narrow period dropdown to selected year(s)
    const availablePeriods = useMemo(() => {
        const allPeriods = (filterOptions?.periods ?? []).map(String);
        const selectedYears = filters.periodYear ?? [];
        if (selectedYears.length === 0) return allPeriods;
        const yearNums = selectedYears.map(Number);
        return allPeriods
            .filter(p => yearNums.includes(Math.floor(Number(p) / 100)))
            .sort((a, b) => Number(b) - Number(a));
    }, [filterOptions?.periods, filters.periodYear]);

    return (
        <>
            <MultiSelect
                label="Created By"
                options={filterOptions?.posterIds ?? []}
                selected={filters.createdBy ?? []}
                onChange={v => updateArrayFilter('createdBy', v)}
            />
            <MultiSelect
                label="Period Year"
                options={(filterOptions?.periodYears ?? []).map(String)}
                selected={(filters.periodYear ?? []).map(String)}
                onChange={onPeriodYearChange}
            />
            <MultiSelect
                label="Period"
                options={availablePeriods}
                selected={(filters.period ?? []).map(String)}
                onChange={v => updateArrayFilter('period', v)}
            />
            <MultiSelect
                label="Ledger"
                options={filterOptions?.ledgerNames ?? []}
                selected={filters.ledgerName ?? []}
                onChange={v => updateArrayFilter('ledgerName', v)}
            />
            <MultiSelect
                label="Currency"
                options={filterOptions?.ledgerCurrencies ?? []}
                selected={filters.ledgerCurrency ?? []}
                onChange={v => updateArrayFilter('ledgerCurrency', v)}
            />
            <MultiSelect
                label="JE Source"
                options={filterOptions?.jeSources ?? []}
                selected={filters.jeSource ?? []}
                onChange={v => updateArrayFilter('jeSource', v)}
            />
            <MultiSelect
                label="JE Category"
                options={filterOptions?.jeCategories ?? []}
                selected={filters.jeCategory ?? []}
                onChange={v => updateArrayFilter('jeCategory', v)}
            />
            <MultiSelect
                label="Company (Seg1)"
                options={filterOptions?.segment1Values ?? []}
                selected={filters.segment1 ?? []}
                onChange={v => updateArrayFilter('segment1', v)}
            />
            <MultiSelect
                label="Account (Seg3)"
                options={filterOptions?.segment3Values ?? []}
                selected={filters.segment3 ?? []}
                onChange={v => updateArrayFilter('segment3', v)}
            />
            <MultiSelect
                label="Account Type"
                options={filterOptions?.actTypes ?? []}
                selected={filters.actType ?? []}
                onChange={v => updateArrayFilter('actType', v)}
            />
        </>
    );
};

export default CATMFilterDropdowns;
