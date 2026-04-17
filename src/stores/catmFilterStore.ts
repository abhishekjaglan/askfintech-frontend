import { create } from 'zustand';
import type { CATMFilters, Granularity } from '../services/catmAnalyticsApi';

interface CATMFilterState {
    filters: CATMFilters;
    granularity: Granularity;
    reversalMode: 'include' | 'exclude' | 'only';

    setFilters: (filtersOrUpdater: CATMFilters | ((prev: CATMFilters) => CATMFilters)) => void;
    updateFilter: <K extends keyof CATMFilters>(key: K, value: CATMFilters[K]) => void;
    clearFilters: () => void;
    setGranularity: (g: Granularity) => void;
    setReversalMode: (v: 'include' | 'exclude' | 'only') => void;
}

export const useCATMFilterStore = create<CATMFilterState>((set) => ({
    filters: {},
    granularity: 'batch',
    reversalMode: 'exclude',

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

    setReversalMode: (reversalMode) => set({ reversalMode }),
}));
