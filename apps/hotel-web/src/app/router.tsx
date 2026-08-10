import { Navigate, createBrowserRouter } from 'react-router';
import { HotelLayout } from '@/app/layouts/HotelLayout';
import { HotelProvider } from '@/app/providers/HotelProvider';
import { ProtectedRoute } from '@/app/routes/ProtectedRoute';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { CalendarPage } from '@/features/reservations/pages/CalendarPage';
import { ErrorState } from '@/shared/components/ErrorState';

function ProtectedHotelLayout() {
  return (
    <HotelProvider>
      <HotelLayout />
    </HotelProvider>
  );
}

function RouteError() {
  return <ErrorState title="No se pudo abrir la página" message="Ocurrió un error inesperado en la navegación." />;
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
          { index: true, element: <Navigate to="/calendar" replace /> },
          { path: 'calendar', Component: CalendarPage },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/calendar" replace /> },
]);
