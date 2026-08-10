import { jsx as _jsx } from "react/jsx-runtime";
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { AuthProvider } from './AuthProvider';
export function AppProviders({ children }) {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 30_000,
                retry: (failureCount, error) => {
                    const status = typeof error === 'object' && error !== null && 'status' in error
                        ? Number(error.status)
                        : 0;
                    if ([401, 403, 404].includes(status))
                        return false;
                    return failureCount < 1;
                },
                refetchOnWindowFocus: false,
            },
            mutations: { retry: 0 },
        },
    }));
    return (_jsx(QueryClientProvider, { client: queryClient, children: _jsx(AuthProvider, { children: children }) }));
}
