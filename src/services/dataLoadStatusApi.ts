/**
 * Data Load Status API
 * Fetches job status information for dashboard status banners
 */

const API_BASE = '/api/data-load-status';

function getAuthToken(): string | null {
  return sessionStorage.getItem('token') || localStorage.getItem('token');
}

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

/**
 * Get the latest status for a specific job
 */
export async function getLatestJobStatus(jobName: 'MJE_INCREMENTAL' | 'CLOSE_TASK_SYNC' | 'ATR_DATA_LOAD'): Promise<JobStatus | null> {
  const token = getAuthToken();
  if (!token) return null;

  try {
    const response = await fetch(`${API_BASE}/latest/${jobName}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error(`Failed to fetch job status: ${response.statusText}`);
    }

    const result = await response.json();
    return result.success ? result.data : null;
  } catch (error) {
    console.error('Error fetching job status:', error);
    return null;
  }
}

/**
 * Get the latest status for all jobs
 */
export async function getAllLatestStatuses(): Promise<JobStatus[]> {
  const token = getAuthToken();
  if (!token) return [];

  try {
    const response = await fetch(`${API_BASE}/latest`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch all job statuses: ${response.statusText}`);
    }

    const result = await response.json();
    return result.success ? result.data : [];
  } catch (error) {
    console.error('Error fetching all job statuses:', error);
    return [];
  }
}
