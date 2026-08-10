import { jsx as _jsx } from "react/jsx-runtime";
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/app/providers/AuthProvider';
import { LoadingScreen } from '@/shared/components/LoadingScreen';
export function ProtectedRoute() {
    const { session, isLoading } = useAuth();
    const location = useLocation();
    if (isLoading)
        return _jsx(LoadingScreen, { label: "Validando sesi\u00F3n\u2026" });
    if (!session)
        return _jsx(Navigate, { to: "/login", replace: true, state: { from: location.pathname } });
    return _jsx(Outlet, {});
}
