/**
 * Permission hooks for conditional rendering based on user permissions.
 */

import { useAuthStore } from '../stores/authStore';

/**
 * Check if the current user has a specific permission.
 * @example const canViewMJE = usePermission('dashboard', 'mje');
 */
export function usePermission(module: string, feature: string): boolean {
    return useAuthStore((state) => {
        const permissions = state.user?.permissions ?? [];
        return permissions.includes(`${module}:${feature}`);
    });
}

/**
 * Check if the current user has ANY of the listed permissions (OR logic).
 * @example const canViewAnyDashboard = useAnyPermission(['dashboard:mje', 'dashboard:atr']);
 */
export function useAnyPermission(requiredPermissions: string[]): boolean {
    return useAuthStore((state) => {
        const permissions = state.user?.permissions ?? [];
        return requiredPermissions.some(p => permissions.includes(p));
    });
}
