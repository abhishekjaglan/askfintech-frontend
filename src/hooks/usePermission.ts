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
 * @example const canViewAnyDashboard = useAnyPermission(['dashboard:mje', 'dashboard:atr', 'dashboard:catm']);
 */
export function useAnyPermission(requiredPermissions: string[]): boolean {
    return useAuthStore((state) => {
        const permissions = state.user?.permissions ?? [];
        return requiredPermissions.some(p => permissions.includes(p));
    });
}

/**
 * Agent-to-permission mapping (must match backend AGENT_PERMISSION_MAP)
 */
export const AGENT_PERMISSION_MAP: Record<string, string> = {
    confluence: 'rag:confluence',
    month_end_close: 'text_to_sql:close_tasks',
    manual_journal_entries: 'text_to_sql:manual_journal_entries',
    catm_manual_journal_entries: 'text_to_sql:catm_manual_journal_entries',
    misc_mcp: 'mcp:tools',
};
