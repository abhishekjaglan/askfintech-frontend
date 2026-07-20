/**
 * DataLoadStatusBanner
 * Displays a warning banner when a data load job has failed.
 * Shows error details and last successful refresh time.
 */

import React, { useState, useEffect } from 'react';
import { getLatestJobStatus } from '../services/dataLoadStatusApi';
import type { JobStatus } from '../services/dataLoadStatusApi';

interface DataLoadStatusBannerProps {
  /** The job name to monitor */
  jobName: 'MJE_INCREMENTAL' | 'CLOSE_TASK_SYNC' | 'ATR_DATA_LOAD' | 'REVPRO_LOAD';
  /** Display name for the data source */
  dataSourceName?: string;
}

/**
 * Format timestamp to EST display
 */
function formatDateTime(isoString: string | null): string {
  if (!isoString) return 'Unknown';
  try {
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
      timeZone: 'America/New_York',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }) + ' ET';
  } catch {
    return 'Unknown';
  }
}

const DataLoadStatusBanner: React.FC<DataLoadStatusBannerProps> = ({ 
  jobName,
  dataSourceName 
}) => {
  const [status, setStatus] = useState<JobStatus | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const displayName = dataSourceName || (
    jobName === 'MJE_INCREMENTAL' ? 'MJE Data' : 
    jobName === 'CLOSE_TASK_SYNC' ? 'Close Task Data' :
    jobName === 'REVPRO_LOAD' ? 'RevPro-GL Data' :
    'ATR Data'
  );

  useEffect(() => {
    const fetchStatus = async () => {
      const jobStatus = await getLatestJobStatus(jobName);
      setStatus(jobStatus);
    };

    fetchStatus();
    
    // Refresh status every 5 minutes
    const interval = setInterval(fetchStatus, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [jobName]);

  // Don't show banner if:
  // - No status data
  // - Status is not 'failed'
  // - User has dismissed it
  if (!status || status.status !== 'failed' || isDismissed) {
    return null;
  }

  return (
    <div 
      style={{
        backgroundColor: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: '8px',
        padding: '12px 16px',
        marginBottom: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Warning Icon */}
          <svg 
            width="20" 
            height="20" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="#dc2626" 
            strokeWidth="2" 
            strokeLinecap="round" 
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
          
          <div>
            <span style={{ color: '#991b1b', fontWeight: 600, fontSize: '14px' }}>
              {displayName} Load Failed
            </span>
            <span style={{ color: '#b91c1c', fontSize: '13px', marginLeft: '8px' }}>
              Last attempt: {formatDateTime(status.started_at)}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Expand/Collapse Button */}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            style={{
              background: 'none',
              border: 'none',
              color: '#b91c1c',
              cursor: 'pointer',
              fontSize: '12px',
              padding: '4px 8px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            {isExpanded ? 'Hide Details' : 'Show Details'}
            <svg 
              width="12" 
              height="12" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2"
              style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
            >
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>

          {/* Dismiss Button */}
          <button
            onClick={() => setIsDismissed(true)}
            style={{
              background: 'none',
              border: 'none',
              color: '#9ca3af',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
            title="Dismiss"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      {/* Expanded Error Details */}
      {isExpanded && status.error_message && (
        <div 
          style={{
            backgroundColor: '#fee2e2',
            borderRadius: '4px',
            padding: '10px 12px',
            fontSize: '12px',
            color: '#7f1d1d',
            fontFamily: 'monospace',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            maxHeight: '120px',
            overflow: 'auto'
          }}
        >
          {status.error_message}
        </div>
      )}

      <div style={{ fontSize: '12px', color: '#6b7280' }}>
        Analytics data may be stale. Please contact the FinanceTech team if this persists.
      </div>
    </div>
  );
};

export default DataLoadStatusBanner;
