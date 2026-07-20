/**
 * Access Request API Service
 * Typed Axios calls for the access-request endpoints.
 */

import apiClient from './api';

export interface AccessRequest {
    id: number;
    requester_id: string;
    requester_email: string;
    requester_name: string;
    permission_string: string;
    status: 'pending' | 'approved' | 'rejected';
    reason: string | null;
    reviewed_by: string | null;
    review_note: string | null;
    created_at: string;
    reviewed_at: string | null;
}

/** Submit a new access request (any authenticated user) */
export async function submitAccessRequest(permission: string, reason?: string): Promise<AccessRequest> {
    const res = await apiClient.post('/access-requests', { permission, reason });
    return res.data.data.request;
}

/** Get the current user's requests */
export async function getMyRequests(): Promise<AccessRequest[]> {
    const res = await apiClient.get('/access-requests/mine');
    return res.data.data.requests;
}

/** Get permission strings the current user has pending requests for */
export async function getMyPendingPermissions(): Promise<string[]> {
    const res = await apiClient.get('/access-requests/mine/pending-permissions');
    return res.data.data.permissions;
}

/** Get all pending requests (admin) */
export async function getPendingRequests(): Promise<AccessRequest[]> {
    const res = await apiClient.get('/access-requests/pending');
    return res.data.data.requests;
}

/** Get count of pending requests (admin, for badge) */
export async function getPendingCount(): Promise<number> {
    const res = await apiClient.get('/access-requests/pending/count');
    return res.data.data.count;
}

/** Approve a pending request (admin) */
export async function approveAccessRequest(id: number, reviewNote?: string): Promise<AccessRequest> {
    const res = await apiClient.post(`/access-requests/${id}/approve`, { reviewNote });
    return res.data.data.request;
}

/** Reject a pending request (admin) */
export async function rejectAccessRequest(id: number, reviewNote?: string): Promise<AccessRequest> {
    const res = await apiClient.post(`/access-requests/${id}/reject`, { reviewNote });
    return res.data.data.request;
}
