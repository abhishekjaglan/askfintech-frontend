/**
 * FeatureGate
 *
 * Declarative RBAC wrapper for any UI element or section.
 * Renders `children` when the user has the required permission;
 * renders `LockedFeatureOverlay` (inline or card variant) otherwise.
 *
 * This is the canonical way to gate sub-features inside a page that the user
 * already has page-level access to (e.g. a toggle, a data source tab, a button).
 *
 * For full-page route guards, keep using `<ProtectedRoute>` in App.tsx.
 *
 * @example — card variant (large section)
 *   <FeatureGate permission={PERMISSIONS.DASHBOARD.ATR} variant="card">
 *     <ATRChart />
 *   </FeatureGate>
 *
 * @example — inline variant (button / toggle)
 *   <FeatureGate permission={PERMISSIONS.JIRA_INTAKE.SUBMIT} variant="inline">
 *     <JiraButton />
 *   </FeatureGate>
 */

import React from 'react';
import { useFeatureGate } from '../hooks/useFeatureGate';
import LockedFeatureOverlay from './LockedFeatureOverlay';

interface FeatureGateProps {
    /** Permission string — use PERMISSIONS.MODULE.FEATURE constant */
    permission: string;
    /** Overlay variant passed to LockedFeatureOverlay */
    variant?: 'inline' | 'card';
    /** Extra className on the wrapper div (card variant only) */
    className?: string;
    children: React.ReactNode;
}

const FeatureGate: React.FC<FeatureGateProps> = ({
    permission,
    variant = 'inline',
    className = '',
    children,
}) => {
    const { hasAccess } = useFeatureGate(permission);

    if (hasAccess) {
        return <>{children}</>;
    }

    return (
        <LockedFeatureOverlay
            permissionString={permission}
            variant={variant}
            className={className}
        />
    );
};

export default FeatureGate;
