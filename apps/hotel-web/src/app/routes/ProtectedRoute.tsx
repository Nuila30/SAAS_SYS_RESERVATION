import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/app/providers/AuthProvider';
import { LoadingScreen } from '@/shared/components/LoadingScreen';

export function ProtectedRoute() {
  const { session, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <LoadingScreen label="Validando sesión…" />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
