import { jsx as _jsx } from "react/jsx-runtime";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, } from 'react';
import { getSession, logout as logoutRequest } from '@/features/auth/api/auth.api';
import { HttpError } from '@/shared/api/httpClient';
const AuthContext = createContext(null);
const sessionKey = ['hotel-session'];
export function AuthProvider({ children }) {
    const queryClient = useQueryClient();
    const sessionQuery = useQuery({
        queryKey: sessionKey,
        queryFn: getSession,
        retry: false,
        staleTime: 60_000,
    });
    const refreshSession = useCallback(async () => {
        try {
            const session = await queryClient.fetchQuery({
                queryKey: sessionKey,
                queryFn: getSession,
                staleTime: 0,
            });
            return session;
        }
        catch (error) {
            if (error instanceof HttpError && error.status === 401)
                return null;
            throw error;
        }
    }, [queryClient]);
    const signOut = useCallback(async () => {
        try {
            await logoutRequest();
        }
        finally {
            queryClient.setQueryData(sessionKey, null);
            queryClient.clear();
        }
    }, [queryClient]);
    const session = sessionQuery.data ?? null;
    const value = useMemo(() => ({ session, isLoading: sessionQuery.isPending, refreshSession, signOut }), [session, sessionQuery.isPending, refreshSession, signOut]);
    return _jsx(AuthContext.Provider, { value: value, children: children });
}
export function useAuth() {
    const context = useContext(AuthContext);
    if (!context)
        throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
    return context;
}
