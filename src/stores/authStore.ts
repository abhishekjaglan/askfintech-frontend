import { create } from 'zustand';
import type { User } from '../types';

interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    
    // Actions
    setUser: (user: User | null) => void;
    setToken: (token: string | null) => void;
    setLoading: (loading: boolean) => void;
    login: (user: User, token: string) => void;
    logout: () => void;
    hasPermission: (module: string, feature: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
    user: null,
    token: sessionStorage.getItem('token'),
    isAuthenticated: false,
    isLoading: false,

    setUser: (user) => set({ user, isAuthenticated: !!user }),
    
    setToken: (token) => {
        if (token) {
            sessionStorage.setItem('token', token);
        } else {
            sessionStorage.removeItem('token');
        }
        set({ token });
    },
    
    setLoading: (isLoading) => set({ isLoading }),
    
    login: (user, token) => {
        sessionStorage.setItem('token', token);
        set({ 
            user, 
            token, 
            isAuthenticated: true,
            isLoading: false 
        });
    },
    
    logout: () => {
        sessionStorage.removeItem('token');
        set({ 
            user: null, 
            token: null, 
            isAuthenticated: false,
            isLoading: false 
        });
    },

    hasPermission: (module: string, feature: string) => {
        const user = get().user;
        if (!user) return false;
        return (user.permissions ?? []).includes(`${module}:${feature}`);
    },
}));
