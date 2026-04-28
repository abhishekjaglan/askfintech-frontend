/**
 * useFeatureGate
 *
 * Unified RBAC hook for components. Merges permission check + pending/submitting
 * state from accessRequestStore into a single ergonomic API.
 *
 * @example
 *   const { hasAccess, isPending, isSubmitting, requestAccess } =
 *       useFeatureGate(PERMISSIONS.DASHBOARD.MJE);
 *
 *   if (!hasAccess) return <LockedFeatureOverlay permissionString={PERMISSIONS.DASHBOARD.MJE} />;
 */

import { useAuthStore } from '../stores/authStore';
import { useAccessRequestStore } from '../stores/accessRequestStore';

export interface FeatureGateResult {
    /** True if the current user has this permission */
    hasAccess: boolean;
    /** True if a request for this permission is pending admin approval */
    isPending: boolean;
    /** True while the access request is being submitted */
    isSubmitting: boolean;
    /** Submit an access request (no-op if already pending or already granted) */
    requestAccess: (reason?: string) => void;
}

export function useFeatureGate(permission: string): FeatureGateResult {
    const hasAccess = useAuthStore(s =>
        (s.user?.permissions ?? []).includes(permission)
    );

    const pendingPermissions = useAccessRequestStore(s => s.pendingPermissions);
    const submitting = useAccessRequestStore(s => s.submitting);
    const storeRequestAccess = useAccessRequestStore(s => s.requestAccess);

    const isPending = !hasAccess && pendingPermissions.includes(permission);
    const isSubmitting = submitting === permission;

    const requestAccess = (reason?: string) => {
        if (!hasAccess && !isPending && !isSubmitting) {
            storeRequestAccess(permission, reason);
        }
    };

    return { hasAccess, isPending, isSubmitting, requestAccess };
}
