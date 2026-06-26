/**
 * User Management Page
 * 
 * Only accessible to users with admin:assign_roles permission.
 * Lists all users with a grouped permission view:
 *   - Module pills shown per user (rag, dashboard, text_to_sql, etc.)
 *   - Click a module pill to expand and toggle individual features
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../services/api';
import { useAuthStore } from '../stores/authStore';
import AccessRequestsPanel from '../components/AccessRequestsPanel';

interface PermissionDef {
    id: number;
    module: string;
    feature: string;
    description: string;
}

interface UserWithPermissions {
    id: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
    permissions: string[];
    isActive: boolean;
}

/** Group permission defs by module */
function groupByModule(defs: PermissionDef[]): Record<string, PermissionDef[]> {
    const groups: Record<string, PermissionDef[]> = {};
    for (const d of defs) {
        if (!groups[d.module]) groups[d.module] = [];
        groups[d.module].push(d);
    }
    return groups;
}

/** Module display config */
const MODULE_META: Record<string, { label: string; color: string; bg: string }> = {
    rag:        { label: 'RAG',        color: '#1d4ed8', bg: '#dbeafe' },
    dashboard:  { label: 'Analytics',  color: '#7c3aed', bg: '#ede9fe' },
    text_to_sql:{ label: 'Text-to-SQL',color: '#0d9488', bg: '#ccfbf1' },
    mcp:        { label: 'MCP',        color: '#c2410c', bg: '#ffedd5' },
    admin:      { label: 'Admin',      color: '#be123c', bg: '#ffe4e6' },
};

function getModuleMeta(mod: string) {
    return MODULE_META[mod] ?? { label: mod, color: '#374151', bg: '#f3f4f6' };
}

const UserManagement: React.FC = () => {
    const navigate = useNavigate();
    const permissions = useAuthStore(s => s.user?.permissions ?? []);
    const hasAssignRoles = permissions.includes('admin:assign_roles');
    const hasApproveRequests = permissions.includes('admin:approve_requests');
    type TabId = 'users' | 'requests';
    const defaultTab: TabId = hasAssignRoles ? 'users' : 'requests';
    const [activeTab, setActiveTab] = useState<TabId>(defaultTab);
    const showTabs = hasAssignRoles && hasApproveRequests;

    const [users, setUsers] = useState<UserWithPermissions[]>([]);
    const [permissionDefs, setPermissionDefs] = useState<PermissionDef[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [updatingCell, setUpdatingCell] = useState<string | null>(null);
    // Tracks which user+module is expanded: "userId:module"
    const [expandedModule, setExpandedModule] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const [usersRes, permsRes] = await Promise.all([
                apiClient.get('/rbac/users'),
                apiClient.get('/rbac/permissions'),
            ]);
            setUsers(usersRes.data?.data?.users ?? []);
            setPermissionDefs(permsRes.data?.data?.permissions ?? []);
            setError(null);
        } catch (err: any) {
            setError(err.response?.data?.message || err.message || 'Failed to load data');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const togglePermission = async (userId: string, permissionString: string, currentlyHas: boolean) => {
        const cellKey = `${userId}:${permissionString}`;
        setUpdatingCell(cellKey);
        try {
            if (currentlyHas) {
                await apiClient.delete(`/rbac/users/${userId}/permissions`, {
                    data: { permission: permissionString },
                });
            } else {
                await apiClient.post(`/rbac/users/${userId}/permissions`, {
                    permission: permissionString,
                });
            }
            setUsers(prev =>
                prev.map(u => {
                    if (u.id !== userId) return u;
                    const newPerms = currentlyHas
                        ? u.permissions.filter(p => p !== permissionString)
                        : [...u.permissions, permissionString];
                    return { ...u, permissions: newPerms };
                })
            );
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to update permission');
        } finally {
            setUpdatingCell(null);
        }
    };

    const moduleGroups = groupByModule(permissionDefs);
    const modules = Object.keys(moduleGroups);

    /** How many features does a user have in a given module? */
    const moduleFeatureCount = (user: UserWithPermissions, mod: string): number => {
        const features = moduleGroups[mod] ?? [];
        return features.filter(f => user.permissions.includes(`${f.module}:${f.feature}`)).length;
    };

    const toggleExpanded = (userId: string, mod: string) => {
        const key = `${userId}:${mod}`;
        setExpandedModule(prev => (prev === key ? null : key));
    };

    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
                <p style={{ color: '#6b7280', fontSize: 16 }}>Loading users...</p>
            </div>
        );
    }

    return (
        <div className="page-responsive-container" style={{ minHeight: '100vh', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)' }}>
            {/* Header */}
            <div
                className="page-header-bar"
                style={{
                    background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)',
                    padding: '14px 28px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                }}
            >
                <button
                    onClick={() => navigate('/')}
                    style={{
                        background: 'rgba(255,255,255,0.15)',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 18,
                        padding: '6px 10px',
                        borderRadius: 8,
                        color: '#fff',
                    }}
                    title="Back to Home"
                >
                    ←
                </button>
                <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#fff' }}>
                    User Permission Management
                </h1>
            </div>

            {/* Sub-navbar tabs */}
            {showTabs && (
                <div style={{
                    background: '#fff',
                    borderBottom: '1px solid #e5e7eb',
                    padding: '0 28px',
                    display: 'flex',
                    gap: 0,
                }}>
                    <button
                        onClick={() => setActiveTab('users')}
                        style={{
                            padding: '12px 20px',
                            fontSize: 14,
                            fontWeight: 600,
                            background: 'none',
                            border: 'none',
                            borderBottom: activeTab === 'users' ? '3px solid #4338ca' : '3px solid transparent',
                            color: activeTab === 'users' ? '#4338ca' : '#6b7280',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                        }}
                    >
                        👥 Users
                    </button>
                    <button
                        onClick={() => setActiveTab('requests')}
                        style={{
                            padding: '12px 20px',
                            fontSize: 14,
                            fontWeight: 600,
                            background: 'none',
                            border: 'none',
                            borderBottom: activeTab === 'requests' ? '3px solid #d97706' : '3px solid transparent',
                            color: activeTab === 'requests' ? '#d97706' : '#6b7280',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                        }}
                    >
                        🔐 Access Requests
                    </button>
                </div>
            )}

            {/* Access Requests tab content */}
            {activeTab === 'requests' && <AccessRequestsPanel />}

            {/* Users tab content */}
            {activeTab === 'users' && (
            <>
            {/* Error banner */}
            {error && (
                <div style={{ background: '#fef2f2', color: '#991b1b', padding: '10px 28px', fontSize: 14 }}>
                    {error}
                    <button onClick={() => setError(null)} style={{ marginLeft: 12, cursor: 'pointer', fontWeight: 600, background: 'none', border: 'none', color: '#991b1b' }}>✕</button>
                </div>
            )}

            {/* User cards */}
            <div className="user-mgmt-cards" style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                {users.map(u => {
                    const displayName = u.firstName && u.lastName
                        ? `${u.firstName} ${u.lastName}`
                        : u.username;
                    const initials = u.firstName && u.lastName
                        ? `${u.firstName[0]}${u.lastName[0]}`.toUpperCase()
                        : u.username.substring(0, 2).toUpperCase();

                    return (
                        <div
                            key={u.id}
                            style={{
                                background: '#fff',
                                borderRadius: 12,
                                border: '1px solid #e5e7eb',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                                overflow: 'hidden',
                            }}
                        >
                            {/* User info + module pills row */}
                            <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                                {/* Avatar */}
                                <div
                                    style={{
                                        width: 40, height: 40, borderRadius: '50%',
                                        background: 'linear-gradient(135deg, #4338ca, #6366f1)',
                                        color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontWeight: 700, fontSize: 14, flexShrink: 0,
                                    }}
                                >
                                    {initials}
                                </div>

                                {/* Name + email */}
                                <div style={{ minWidth: 180, flexShrink: 0 }}>
                                    <div style={{ fontWeight: 600, fontSize: 14, color: '#111827' }}>{displayName}</div>
                                    <div style={{ fontSize: 12, color: '#6b7280' }}>{u.email}</div>
                                </div>

                                {/* Module pills */}
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: 1 }}>
                                    {modules.map(mod => {
                                        const meta = getModuleMeta(mod);
                                        const total = moduleGroups[mod].length;
                                        const active = moduleFeatureCount(u, mod);
                                        const isExpanded = expandedModule === `${u.id}:${mod}`;

                                        return (
                                            <button
                                                key={mod}
                                                onClick={() => toggleExpanded(u.id, mod)}
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: 6,
                                                    padding: '5px 12px',
                                                    borderRadius: 20,
                                                    border: isExpanded ? `2px solid ${meta.color}` : '1px solid #e5e7eb',
                                                    background: active > 0 ? meta.bg : '#f9fafb',
                                                    color: active > 0 ? meta.color : '#9ca3af',
                                                    fontSize: 12,
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                    transition: 'all 0.15s',
                                                }}
                                                title={`${meta.label}: ${active}/${total} features enabled. Click to expand.`}
                                            >
                                                {meta.label}
                                                <span
                                                    style={{
                                                        background: active > 0 ? meta.color : '#d1d5db',
                                                        color: '#fff',
                                                        borderRadius: 10,
                                                        padding: '1px 6px',
                                                        fontSize: 10,
                                                        fontWeight: 700,
                                                    }}
                                                >
                                                    {active}/{total}
                                                </span>
                                                <span style={{ fontSize: 10 }}>{isExpanded ? '▲' : '▼'}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Expanded feature panel */}
                            {modules.map(mod => {
                                if (expandedModule !== `${u.id}:${mod}`) return null;
                                const meta = getModuleMeta(mod);
                                const features = moduleGroups[mod];

                                return (
                                    <div
                                        key={mod}
                                        style={{
                                            borderTop: `2px solid ${meta.bg}`,
                                            background: '#fafbfc',
                                            padding: '14px 20px 14px 76px', // indent to align under name
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            gap: 10,
                                        }}
                                    >
                                        {features.map(f => {
                                            const ps = `${f.module}:${f.feature}`;
                                            const has = u.permissions.includes(ps);
                                            const cellKey = `${u.id}:${ps}`;
                                            const isUpdating = updatingCell === cellKey;

                                            return (
                                                <button
                                                    key={ps}
                                                    onClick={() => togglePermission(u.id, ps, has)}
                                                    disabled={isUpdating}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: 6,
                                                        padding: '6px 14px',
                                                        borderRadius: 8,
                                                        border: has ? `1px solid ${meta.color}40` : '1px solid #e5e7eb',
                                                        background: has ? meta.bg : '#fff',
                                                        color: has ? meta.color : '#6b7280',
                                                        fontSize: 13,
                                                        fontWeight: 500,
                                                        cursor: isUpdating ? 'wait' : 'pointer',
                                                        transition: 'all 0.15s',
                                                        opacity: isUpdating ? 0.6 : 1,
                                                    }}
                                                    title={f.description || ps}
                                                >
                                                    <span style={{
                                                        width: 18, height: 18, borderRadius: 4,
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        background: has ? meta.color : '#e5e7eb',
                                                        color: '#fff', fontSize: 11, fontWeight: 700,
                                                    }}>
                                                        {isUpdating ? '…' : has ? '✓' : ''}
                                                    </span>
                                                    {f.feature.replace(/_/g, ' ')}
                                                </button>
                                            );
                                        })}
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}

                {users.length === 0 && (
                    <p style={{ textAlign: 'center', color: '#6b7280', marginTop: 32 }}>No users found.</p>
                )}
            </div>
            </>
            )}
        </div>
    );
};

export default UserManagement;
