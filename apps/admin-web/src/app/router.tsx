import { Navigate, createBrowserRouter } from 'react-router';
import { AdminLayout } from '@/app/layouts/AdminLayout';
import { RouteErrorPage } from '@/shared/components/feedback/RouteErrorPage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { ClientsPage } from '@/features/clients/pages/ClientsPage';
import { ClientDetailsPage } from '@/features/clients/pages/ClientDetailsPage';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: AdminLayout,
    ErrorBoundary: RouteErrorPage,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', Component: DashboardPage },
      { path: 'clients', Component: ClientsPage },
      { path: 'clients/:clientId', Component: ClientDetailsPage },
    ],
  },
]);
