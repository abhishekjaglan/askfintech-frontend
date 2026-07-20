/**
 * Data Load Status API
 * Fetches job status information for dashboard status banners
 */

import apiClient from './api';

export interface JobStatus {
  id: number;
  job_name: string;
  status: 'running' | 'success' | 'failed';
  started_at: string;
  ended_at: string | null;
  rows_processed: number;
  error_message: string | null;
  metadata: Record<string, any> | null;
}

interface BackendJobStatus {
  id: number;
  job_name: string;
  status: 'running' | 'success' | 'failed';
  started_at: string;
  completed_at?: string | null;
  rows_affected?: number | null;
  error_message?: string | null;
  details?: Record<string, any> | null;
}

function mapBackendJobStatus(status: BackendJobStatus): JobStatus {
  return {
    id: status.id,
    job_name: status.job_name,
    status: status.status,
    started_at: status.started_at,
    ended_at: status.completed_at ?? null,
    rows_processed: status.rows_affected ?? 0,
    error_message: status.error_message ?? null,
    metadata: status.details ?? null,
  };
}

/**
 * Get the latest status for a specific job
 */
export async function getLatestJobStatus(jobName: 'MJE_INCREMENTAL' | 'CLOSE_TASK_SYNC' | 'ATR_DATA_LOAD' | 'REVPRO_LOAD'): Promise<JobStatus | null> {
  try {
    const response = await apiClient.get<{ status?: BackendJobStatus | null }>(`/data-load-status/${jobName}`);
    const result = response.data;
    return result.status ? mapBackendJobStatus(result.status) : null;
  } catch (error) {
    console.error('Error fetching job status:', error);
    return null;
  }
}

/**
 * Get the latest status for all jobs
 */
export async function getAllLatestStatuses(): Promise<JobStatus[]> {
  try {
    const response = await apiClient.get<{ statuses?: BackendJobStatus[] }>('/data-load-status');
    const result = response.data;
    return (result.statuses ?? []).map(mapBackendJobStatus);
  } catch (error) {
    console.error('Error fetching all job statuses:', error);
    return [];
  }
}
