import { jsx as _jsx } from "react/jsx-runtime";
import { Navigate, createBrowserRouter } from 'react-router';
import { HotelLayout } from '@/app/layouts/HotelLayout';
import { HotelProvider } from '@/app/providers/HotelProvider';
import { ProtectedRoute } from '@/app/routes/ProtectedRoute';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { CalendarPage } from '@/features/reservations/pages/CalendarPage';
import { ErrorState } from '@/shared/components/ErrorState';
function ProtectedHotelLayout() {
    return (_jsx(HotelProvider, { children: _jsx(HotelLayout, {}) }));
}
function RouteError() {
    return _jsx(ErrorState, { title: "No se pudo abrir la p\u00E1gina", message: "Ocurri\u00F3 un error inesperado en la navegaci\u00F3n." });
}
export const router = createBrowserRouter([
    { path: '/login', Component: LoginPage, ErrorBoundary: RouteError },
    {
        Component: ProtectedRoute,
        children: [
            {
                path: '/',
                Component: ProtectedHotelLayout,
                ErrorBoundary: RouteError,
                children: [
                    { index: true, element: _jsx(Navigate, { to: "/calendar", replace: true }) },
                    { path: 'calendar', Component: CalendarPage },
                ],
            },
        ],
    },
    { path: '*', element: _jsx(Navigate, { to: "/calendar", replace: true }) },
]);
