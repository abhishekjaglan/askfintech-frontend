import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useAccessRequestStore } from '../stores/accessRequestStore';

const EMPTY_PERMISSIONS: string[] = [];

interface ProtectedRouteProps {
    children: React.ReactNode;
    /** Single permission or array (any one suffices) in "module:feature" format */
    requiredPermission?: string | string[];
}

const ProtectedRoute = ({ children, requiredPermission }: ProtectedRouteProps) => {
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const isLoading = useAuthStore((state) => state.isLoading);
    const permissions = useAuthStore((state) => state.user?.permissions ?? EMPTY_PERMISSIONS);
    const pendingPermissions = useAccessRequestStore((state) => state.pendingPermissions);
    const requestAccess = useAccessRequestStore((state) => state.requestAccess);
    const submitting = useAccessRequestStore((state) => state.submitting);

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="text-center">
                    <svg className="animate-spin h-12 w-12 text-blue-600 mx-auto mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <p className="text-gray-600 dark:text-gray-400">Loading...</p>
                </div>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    // Permission gate: support single string or array (any one suffices)
    const requiredList = requiredPermission
        ? (Array.isArray(requiredPermission) ? requiredPermission : [requiredPermission])
        : [];
    const hasAccess = requiredList.length === 0 || requiredList.some(p => permissions.includes(p));

    if (!hasAccess) {
        // Determine the first missing permission to offer request
        const missingPermission = requiredList.find(p => !permissions.includes(p)) ?? requiredList[0];
        const isPending = pendingPermissions.includes(missingPermission);
        const isSubmitting = submitting === missingPermission;

        return (
            <div className="relative min-h-screen">
                {/* Background — render actual page content, visible but non-interactive */}
                <div
                    style={{ filter: 'blur(3px)', opacity: 0.7, pointerEvents: 'none', userSelect: 'none' }}
                    aria-hidden="true"
                >
                    {children}
                </div>

                {/* Centered lock overlay */}
                <div className="absolute inset-0 flex items-center justify-center z-50" style={{ background: 'rgba(0,0,0,0.15)' }}>
                    <div className="text-center max-w-sm rounded-2xl shadow-2xl p-8 border-2 border-amber-300 dark:border-amber-700" style={{ background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(12px)' }}>
                        {/* Golden lock icon */}
                        <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                            <svg className="w-8 h-8 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                        </div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Access Required</h1>
                        <p className="text-gray-500 dark:text-gray-400 mb-6 text-sm">
                            You don't have permission to view this page.
                        </p>
                        {isPending ? (
                            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 text-sm font-semibold">
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"/></svg>
                                Request Pending
                            </div>
                        ) : (
                            <button
                                onClick={() => requestAccess(missingPermission)}
                                disabled={isSubmitting}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <>
                                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                                        Requesting...
                                    </>
                                ) : (
                                    <>
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                                        Request Access
                                    </>
                                )}
                            </button>
                        )}
                        <div className="mt-4">
                            <a href="/" className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 underline">
                                Go to Home
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return <>{children}</>;
};

export default ProtectedRoute;
