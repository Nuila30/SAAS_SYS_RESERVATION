import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type PropsWithChildren,
} from 'react';
import type { HotelSessionResponse } from '@saas/contracts';
import { getSession, logout as logoutRequest } from '@/features/auth/api/auth.api';
import { HttpError } from '@/shared/api/httpClient';

interface AuthContextValue {
  session: HotelSessionResponse | null;
  isLoading: boolean;
  refreshSession: () => Promise<HotelSessionResponse | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const sessionKey = ['hotel-session'] as const;

export function AuthProvider({ children }: PropsWithChildren) {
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
    } catch (error) {
      if (error instanceof HttpError && error.status === 401) return null;
      throw error;
    }
  }, [queryClient]);

  const signOut = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      queryClient.setQueryData(sessionKey, null);
      queryClient.clear();
    }
  }, [queryClient]);

  const session = sessionQuery.data ?? null;
  const value = useMemo<AuthContextValue>(
    () => ({ session, isLoading: sessionQuery.isPending, refreshSession, signOut }),
    [session, sessionQuery.isPending, refreshSession, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  return context;
}
