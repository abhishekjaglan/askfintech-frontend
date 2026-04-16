import { create } from 'zustand';
import type { MJEFilters, Granularity, RegionSource } from '../services/mjeAnalyticsApi';

/** Dataset type for the MJE dashboard toggle */
export type DatasetType = 'ncr' | 'catm';

interface MJEFilterState {
    /** Dashboard-level filters (persisted across navigation) */
    filters: MJEFilters;
    /** Header vs Line granularity */
    granularity: Granularity;
    /** 6-month or all data toggle */
    dataRange: '6m' | 'all';
    /** Reversal entry filter mode */
    reversalMode: 'include' | 'exclude' | 'only';
    /** Dataset type toggle (NCR vs CATM) */
    datasetType: DatasetType;
    /** Region source toggle (company hierarchy vs ledger-based) */
    regionSource: RegionSource;

    // Actions
    /** Accepts a plain object OR a callback (prev => next) like React's useState */
    setFilters: (filtersOrUpdater: MJEFilters | ((prev: MJEFilters) => MJEFilters)) => void;
    updateFilter: <K extends keyof MJEFilters>(key: K, value: MJEFilters[K]) => void;
    clearFilters: () => void;
    setGranularity: (g: Granularity) => void;
    setDataRange: (r: '6m' | 'all') => void;
    setReversalMode: (v: 'include' | 'exclude' | 'only') => void;
    setDatasetType: (d: DatasetType) => void;
    setRegionSource: (r: RegionSource) => void;
}

export const useMJEFilterStore = create<MJEFilterState>((set) => ({
    filters: {},
    granularity: 'batch',
    dataRange: '6m',
    reversalMode: 'exclude',
    datasetType: 'ncr',
    regionSource: 'company',

    setFilters: (filtersOrUpdater) =>
        set((state) => ({
            filters: typeof filtersOrUpdater === 'function'
                ? filtersOrUpdater(state.filters)
                : filtersOrUpdater,
        })),

    updateFilter: (key, value) =>
        set((state) => {
            const next = { ...state.filters };
            const isEmpty = Array.isArray(value) ? value.length === 0 : !value;
            if (isEmpty) {
                delete next[key];
            } else {
                Object.assign(next, { [key]: value });
            }
            return { filters: next };
        }),

    clearFilters: () => set({ filters: {} }),

    setGranularity: (granularity) => set({ granularity }),

    setDataRange: (dataRange) => set({ dataRange }),

    setReversalMode: (reversalMode) => set({ reversalMode }),

    setDatasetType: (datasetType) => set({ datasetType, filters: {} }), // Clear filters when switching datasets

    setRegionSource: (regionSource) => set({ regionSource }),
}));
