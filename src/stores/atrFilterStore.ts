import { create } from 'zustand';
import type { ATRFilters } from '../services/atrAnalyticsApi';

interface ATRFilterState {
  /** Dashboard-level filters (persisted across navigation) */
  filters: ATRFilters;
  /** Active tab on the main dashboard */
  activeTab: string;

  // Actions
  setFilters: (filtersOrUpdater: ATRFilters | ((prev: ATRFilters) => ATRFilters)) => void;
  updateFilter: <K extends keyof ATRFilters>(key: K, value: ATRFilters[K]) => void;
  clearFilters: () => void;
  setActiveTab: (tab: string) => void;
}

export const useATRFilterStore = create<ATRFilterState>((set) => ({
  filters: {},
  activeTab: 'callouts',

  setFilters: (filtersOrUpdater) =>
    set((state) => ({
      filters:
        typeof filtersOrUpdater === 'function'
          ? filtersOrUpdater(state.filters)
          : filtersOrUpdater,
    })),

  updateFilter: (key, value) =>
    set((state) => {
      const next = { ...state.filters };
      if (value === undefined || (Array.isArray(value) && value.length === 0)) {
        delete next[key];
      } else {
        (next as any)[key] = value;
      }
      return { filters: next };
    }),

  clearFilters: () => set({ filters: {} }),

  setActiveTab: (tab) => set({ activeTab: tab }),
}));
