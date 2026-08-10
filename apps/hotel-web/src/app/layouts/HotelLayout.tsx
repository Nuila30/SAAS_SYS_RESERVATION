import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '@/app/providers/AuthProvider';
import { useHotel } from '@/app/providers/HotelProvider';

export function HotelLayout() {
  const { session, signOut } = useAuth();
  const hotel = useHotel();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="hotel-shell">
      <header className="hotel-header no-print">
        <div className="hotel-identity">
          {hotel.branding.logoUrl ? (
            <img src={hotel.branding.logoUrl} alt={hotel.branding.logoAltText ?? hotel.branding.displayName} />
          ) : (
            <span className="hotel-monogram">{hotel.branding.displayName.slice(0, 2).toUpperCase()}</span>
          )}
          <div>
            <strong>{hotel.branding.displayName}</strong>
            <small>Panel operativo</small>
          </div>
        </div>

        <nav aria-label="Navegación del hotel">
          <NavLink to="/calendar" className={({ isActive }) => isActive ? 'is-active' : ''}>
            Calendario
          </NavLink>
        </nav>

        <div className="session-menu">
          <span>
            <strong>{session?.user.fullName}</strong>
            <small>{session?.roles.join(' · ')}</small>
          </span>
          <button type="button" onClick={handleLogout}>Cerrar sesión</button>
        </div>
      </header>
      <main className="hotel-main"><Outlet /></main>
    </div>
  );
}
