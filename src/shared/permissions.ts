/**
 * PERMISSIONS — Single source of truth for all permission strings.
 *
 * These must stay in sync with the backend Postgres `permissions` catalog
 * (postgres-init/10-rbac-schema.sql) and AGENT_PERMISSION_MAP in
 * authorizationMiddleware.ts.
 *
 * How to add a new feature:
 *   1. Add the permission entry to the catalog SQL file
 *   2. Add it here in the correct module group
 *   3. Use `PERMISSIONS.MODULE.FEATURE` everywhere — no magic strings.
 */

export const PERMISSIONS = {
    // ── Chat agents ──────────────────────────────────────────────────────────
    RAG: {
        CONFLUENCE: 'rag:confluence',
    },
    TEXT_TO_SQL: {
        CLOSE_TASKS: 'text_to_sql:close_tasks',
        MANUAL_JOURNAL_ENTRIES: 'text_to_sql:manual_journal_entries',
        CATM_MANUAL_JOURNAL_ENTRIES: 'text_to_sql:catm_manual_journal_entries',
    },
    MCP: {
        TOOLS: 'mcp:tools',
    },

    // ── Dashboards ───────────────────────────────────────────────────────────
    DASHBOARD: {
        MJE: 'dashboard:mje',
        ATR: 'dashboard:atr',
        REVPRO: 'dashboard:revpro',
    },

    // ── Administration ───────────────────────────────────────────────────────
    ADMIN: {
        ASSIGN_ROLES: 'admin:assign_roles',
        APPROVE_REQUESTS: 'admin:approve_requests',
    },

    // ── Jira Intake ──────────────────────────────────────────────────────────
    JIRA_INTAKE: {
        SUBMIT: 'jira_intake:submit',
    },
} as const;

/** Union type of all known permission strings (for strict typing if needed) */
export type PermissionString =
    | (typeof PERMISSIONS)[keyof typeof PERMISSIONS][keyof (typeof PERMISSIONS)[keyof typeof PERMISSIONS]];
