import { NavLink, Outlet } from 'react-router';

const links = [
  { to: '/dashboard', label: 'Resumen' },
  { to: '/clients', label: 'Clientes' },
  { to: '/plans', label: 'Planes', disabled: true },
  { to: '/subscriptions', label: 'Suscripciones', disabled: true },
  { to: '/audit', label: 'Auditoría', disabled: true },
];

export function AdminLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">SH</span>
          <div><strong>SaaS Hotelero</strong><small>Administración</small></div>
        </div>
        <nav aria-label="Navegación principal">
          {links.map((link) => link.disabled ? (
            <span className="nav-link is-disabled" key={link.to}>{link.label}<small>Próximamente</small></span>
          ) : (
            <NavLink className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`} to={link.to} key={link.to}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">Administrador de plataforma</div>
      </aside>
      <main className="main-content">
        <header className="topbar">
          <div><small>PLATAFORMA</small><strong>Control general del SaaS</strong></div>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
