import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { getCurrentUser } from '../services/api';

const SSOCallback = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { login } = useAuthStore();
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const handleCallback = async () => {
            const token = searchParams.get('token');
            const ssoError = searchParams.get('error');

            if (ssoError) {
                setError(`SSO login failed: ${ssoError}`);
                setTimeout(() => navigate('/login', { state: { message: `SSO error: ${ssoError}` } }), 3000);
                return;
            }

            if (!token) {
                setError('No token received from SSO');
                setTimeout(() => navigate('/login'), 3000);
                return;
            }

            try {
                // Store token temporarily so getCurrentUser can use it
                sessionStorage.setItem('token', token);

                // Fetch full user profile using the token
                const user = await getCurrentUser(token);

                // Complete login in the auth store
                login(user, token);
                navigate('/', { replace: true });
            } catch (err: any) {
                sessionStorage.removeItem('token');
                setError('Failed to complete SSO login. Please try again.');
                setTimeout(() => navigate('/login'), 3000);
            }
        };

        handleCallback();
    }, [searchParams, navigate, login]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
            <div className="text-center">
                {error ? (
                    <div className="space-y-4">
                        <div className="w-16 h-16 mx-auto bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </div>
                        <p className="text-red-600 dark:text-red-400 font-medium">{error}</p>
                        <p className="text-gray-500 dark:text-gray-400 text-sm">Redirecting to login...</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div className="w-16 h-16 mx-auto">
                            <svg className="animate-spin w-16 h-16 text-[#003D2B]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                        </div>
                        <p className="text-gray-700 dark:text-gray-300 font-medium">Completing sign-in...</p>
                        <p className="text-gray-500 dark:text-gray-400 text-sm">Please wait while we set up your session</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SSOCallback;
