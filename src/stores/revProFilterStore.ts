import { create } from 'zustand';
import type { RevProFilters } from '../services/revProAnalyticsApi';

/** Default filters: count records grouped by RC_ID (deduplicated) out of the box. */
const DEFAULT_FILTERS: RevProFilters = { groupBy: 'rc_id' };

interface RevProFilterState {
    /** Dashboard-level filters (persisted across navigation) */
    filters: RevProFilters;

    // Actions
    /** Accepts a plain object OR a callback (prev => next) like React's useState */
    setFilters: (filtersOrUpdater: RevProFilters | ((prev: RevProFilters) => RevProFilters)) => void;
    updateFilter: <K extends keyof RevProFilters>(key: K, value: RevProFilters[K]) => void;
    clearFilters: () => void;
}

export const useRevProFilterStore = create<RevProFilterState>((set) => ({
    filters: { ...DEFAULT_FILTERS },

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

    clearFilters: () => set({ filters: { ...DEFAULT_FILTERS } }),
}));
