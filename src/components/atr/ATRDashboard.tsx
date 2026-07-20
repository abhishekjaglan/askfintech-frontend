/**
 * ATR Dashboard Page
 * Main dashboard page for Global Reconciliation metrics with tabs
 */

import React, { useState, useCallback, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Tabs } from './shared';
import { useATRFilterStore } from '../../stores/atrFilterStore';
import type { ATRFilters } from '../../services/atrAnalyticsApi';
import { getLatestJobStatus } from '../../services/dataLoadStatusApi';

// Components
import ATRFilterPanel from './ATRFilterPanel';
import ATRKPISummaryCard from './ATRKPISummaryCard';
import StatusByOrgUnitCard from './StatusByOrgUnitCard';
import StatusByRegionCard from './StatusByRegionCard';
import PctClosedCard from './PctClosedCard';
import PctClosedMatrixCard from './PctClosedMatrixCard';
import ReconcilingValueMatrixCard from './ReconcilingValueMatrixCard';
import OpenQueueCard from './OpenQueueCard';
import RejectionsDonutCard from './RejectionsDonutCard';
import AgingCountCard from './AgingCountCard';
import AgingAmountCard from './AgingAmountCard';
import ItemsSummaryCard from './ItemsSummaryCard';
import ItemsByRegionCard from './ItemsByRegionCard';
import ItemsByOrgUnitCard from './ItemsByOrgUnitCard';
import ItemsByAmountCard from './ItemsByAmountCard';
import HistoricalTrendCard from './HistoricalTrendCard';
import HistoricalKPISummaryCard from './HistoricalKPISummaryCard';
import LateReconsTrendCard from './LateReconsTrendCard';
import LateReconsByDaysCard from './LateReconsByDaysCard';
import RejectionsByOrgUnitCard from './RejectionsByOrgUnitCard';
import RejectionsByRegionCard from './RejectionsByRegionCard';
import BalanceByOrgUnitCard from './BalanceByOrgUnitCard';
import BalanceByRegionCard from './BalanceByRegionCard';
import DataLoadStatusBanner from '../DataLoadStatusBanner';
import KeyCalloutsCard from './KeyCalloutsCard';
import RecItemsByRegionAmountCard from './RecItemsByRegionAmountCard';
import AgingRegionSummaryCard from './AgingRegionSummaryCard';
import AgingAmountTrendCard from './AgingAmountTrendCard';

const TABS = [
  { id: 'callouts', label: 'Key Callouts' },
  { id: 'current', label: 'Current Status' },
  { id: 'aging', label: 'Aging & Items' },
  { id: 'historical', label: 'Historical Overview' },
  { id: 'rejections', label: 'Reconciling Items & Rejections' },
];

const ATRDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { filters, activeTab, setFilters, setActiveTab } = useATRFilterStore();
  const [lastRefresh, setLastRefresh] = useState<string | null>(null);
  const [loadingRefresh, setLoadingRefresh] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const pickLatestRefresh = async () => {
      const atrLoad = await getLatestJobStatus('ATR_DATA_LOAD');
      const latest = atrLoad?.ended_at ?? atrLoad?.started_at ?? null;

      if (!cancelled) {
        setLastRefresh(latest);
        setLoadingRefresh(false);
      }
    };

    pickLatestRefresh();
    const interval = setInterval(pickLatestRefresh, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const handleFiltersChange = useCallback((newFilters: typeof filters) => {
    setFilters(newFilters);
  }, [setFilters]);

  return (
    <div className="min-h-screen bg-gray-100 overflow-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-700 shadow sticky top-0 z-50">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between relative">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/reconciliation')}
                className="text-white/70 hover:text-white p-2 rounded-md hover:bg-white/10 transition-colors"
                title="Back to Finance Insights & Analytics"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <div>
                <h1 className="text-lg font-bold text-white">
                  ARCS Post Close KPIs
                </h1>
                <p className="text-xs text-white/60">
                  Account Reconciliation Status & Analysis
                </p>
              </div>
            </div>
            {/* Centered Brand */}
            <h2 
              className="absolute left-1/2 transform -translate-x-1/2 text-xl font-medium text-white cursor-pointer hover:text-gray-200 transition-colors"
              onClick={() => navigate('/')}
              title="Go to Home"
            >
              AskFinanceTech
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-white/60 mr-2 whitespace-nowrap" title="Last data refresh">
                <svg className="w-3 h-3 inline mr-1 -mt-0.5 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Last refresh:{' '}
                {lastRefresh
                  ? `${new Date(lastRefresh).toLocaleString('en-US', {
                      timeZone: 'America/New_York',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })} ET`
                  : loadingRefresh
                    ? 'Loading...'
                    : 'Unavailable'}
              </span>
              <Link
                to="snapshots"
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Snapshots
              </Link>
              <Link
                to="drilldown"
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
                View Details
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* Data Load Status Banner for Close Task sync */}
        <DataLoadStatusBanner jobName="CLOSE_TASK_SYNC" dataSourceName="Close Task Data" />

        {/* Filters */}
        <ATRFilterPanel filters={filters} onChange={handleFiltersChange} />

        {/* Tabs */}
        <div className="mb-6">
          <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />
        </div>

        {/* Tab Content */}
        {activeTab === 'callouts' && (
          <KeyCalloutsTab filters={filters} />
        )}
        {activeTab === 'current' && (
          <CurrentStatusTab filters={filters} />
        )}
        {activeTab === 'aging' && (
          <AgingItemsTab filters={filters} />
        )}
        {activeTab === 'historical' && (
          <HistoricalTab filters={filters} />
        )}
        {activeTab === 'rejections' && (
          <RejectionsTab filters={filters} />
        )}
      </div>
    </div>
  );
};

// Tab Components
interface TabProps {
  filters: ATRFilters;
}

const KeyCalloutsTab: React.FC<TabProps> = ({ filters }) => {
  const [comparePeriod, setComparePeriod] = useState<number>(202512);

  return (
    <div className="space-y-6">
      {/* Key Callouts Summary - uses baseline comparison (default Dec 2025) */}
      <KeyCalloutsCard filters={filters} comparePeriod={comparePeriod} onComparePeriodChange={setComparePeriod} />

      {/* Reconciling Items by Region - own comparison period (default: previous period) */}
      <RecItemsByRegionAmountCard filters={filters} />

      {/* Aging Items Summary by Region - own comparison period (default: previous period) */}
      <AgingRegionSummaryCard filters={filters} />

      {/* Account Reconciliation Trend Analysis - aging x amount-threshold trended from Dec 2024 */}
      <AgingAmountTrendCard filters={filters} />
    </div>
  );
};

const CurrentStatusTab: React.FC<TabProps> = ({ filters }) => (
  <div className="space-y-6">
    {/* KPI Summary */}
    <ATRKPISummaryCard filters={filters} />

    {/* Status Charts Row */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <StatusByOrgUnitCard filters={filters} />
      <StatusByRegionCard filters={filters} />
    </div>

    {/* Matrix Charts Row */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <PctClosedMatrixCard filters={filters} />
      <ReconcilingValueMatrixCard filters={filters} />
    </div>

    {/* % Closed by Org Unit + Open Queue side by side */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <PctClosedCard filters={filters} />
      <OpenQueueCard filters={filters} />
    </div>

    {/* Rejections + Account Balance side by side */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <RejectionsDonutCard filters={filters} />
      <BalanceByRegionCard filters={filters} />
    </div>

    {/* Balance by Org Unit (full width) */}
    <BalanceByOrgUnitCard filters={filters} />
  </div>
);

const AgingItemsTab: React.FC<TabProps> = ({ filters }) => (
  <div className="space-y-6">
    {/* Items Summary */}
    <ItemsSummaryCard filters={filters} />

    {/* Aging Charts Row */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <AgingCountCard filters={filters} />
      <AgingAmountCard filters={filters} />
    </div>

    {/* Items by Dimension Row */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <ItemsByRegionCard filters={filters} />
      <ItemsByOrgUnitCard filters={filters} />
    </div>

    {/* Items by Amount (full width) */}
    <ItemsByAmountCard filters={filters} />
  </div>
);

const HistoricalTab: React.FC<TabProps> = ({ filters }) => (
  <div className="space-y-6">
    {/* Historical KPIs with MoM % Change */}
    <HistoricalKPISummaryCard filters={filters} />

    {/* Historical Trend Charts Row */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <HistoricalTrendCard filters={filters} />
      <LateReconsTrendCard filters={filters} />
    </div>

    {/* Late Recons by Days (full width) */}
    <LateReconsByDaysCard filters={filters} />

    {/* Historical Balance Charts */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <BalanceByOrgUnitCard filters={filters} />
      <BalanceByRegionCard filters={filters} />
    </div>
  </div>
);

const RejectionsTab: React.FC<TabProps> = ({ filters }) => (
  <div className="space-y-6">
    {/* Rejections Charts Row */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <RejectionsByOrgUnitCard filters={filters} />
      <RejectionsByRegionCard filters={filters} />
    </div>

    {/* Items breakdown */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <ItemsByOrgUnitCard filters={filters} />
      <ItemsByAmountCard filters={filters} />
    </div>
  </div>
);

export default ATRDashboard;
