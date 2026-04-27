/**
 * LockedFeatureOverlay
 * 
 * Reusable golden lock overlay for features the user lacks permission for.
 * Shows a lock icon + "Request Access" or "Pending" based on state.
 * 
 * Variants:
 *   - 'inline'  — small lock icon + text, for inline buttons/toggles
 *   - 'card'    — larger card-style overlay for source cards
 */

import React from 'react';
import { useAccessRequestStore } from '../stores/accessRequestStore';

interface LockedFeatureOverlayProps {
    permissionString: string;
    variant?: 'inline' | 'card';
    className?: string;
}

const LockIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
);

const LockedFeatureOverlay: React.FC<LockedFeatureOverlayProps> = ({
    permissionString,
    variant = 'inline',
    className = '',
}) => {
    const pendingPermissions = useAccessRequestStore(s => s.pendingPermissions);
    const requestAccess = useAccessRequestStore(s => s.requestAccess);
    const submitting = useAccessRequestStore(s => s.submitting);

    const isPending = pendingPermissions.includes(permissionString);
    const isSubmitting = submitting === permissionString;

    const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (!isPending && !isSubmitting) {
            requestAccess(permissionString);
        }
    };

    if (variant === 'card') {
        return (
            <div
                className={`flex flex-col items-center justify-center gap-3 p-6 ${className}`}
                onClick={handleClick}
                style={{ cursor: isPending ? 'default' : 'pointer' }}
            >
                <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                    <LockIcon size={24} />
                </div>
                {isPending ? (
                    <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-3 py-1 rounded-full">
                        Request Pending
                    </span>
                ) : isSubmitting ? (
                    <span className="text-xs font-semibold text-amber-600 animate-pulse">
                        Requesting...
                    </span>
                ) : (
                    <span className="text-xs font-semibold text-amber-700 hover:text-amber-800 underline">
                        Request Access
                    </span>
                )}
            </div>
        );
    }

    // inline variant — compact, for buttons/toggles
    return (
        <button
            onClick={handleClick}
            disabled={isPending || isSubmitting}
            className={`inline-flex items-center gap-1.5 text-amber-600 hover:text-amber-700 disabled:cursor-default ${className}`}
            title={isPending ? 'Access request pending' : 'Request access'}
        >
            <LockIcon size={12} />
            <span className="text-xs font-semibold">
                {isPending ? 'Pending' : isSubmitting ? '...' : 'Request Access'}
            </span>
        </button>
    );
};

export default LockedFeatureOverlay;
