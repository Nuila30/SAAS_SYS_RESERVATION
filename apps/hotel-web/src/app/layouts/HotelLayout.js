import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
    return (_jsxs("div", { className: "hotel-shell", children: [_jsxs("header", { className: "hotel-header no-print", children: [_jsxs("div", { className: "hotel-identity", children: [hotel.branding.logoUrl ? (_jsx("img", { src: hotel.branding.logoUrl, alt: hotel.branding.logoAltText ?? hotel.branding.displayName })) : (_jsx("span", { className: "hotel-monogram", children: hotel.branding.displayName.slice(0, 2).toUpperCase() })), _jsxs("div", { children: [_jsx("strong", { children: hotel.branding.displayName }), _jsx("small", { children: "Panel operativo" })] })] }), _jsx("nav", { "aria-label": "Navegaci\u00F3n del hotel", children: _jsx(NavLink, { to: "/calendar", className: ({ isActive }) => isActive ? 'is-active' : '', children: "Calendario" }) }), _jsxs("div", { className: "session-menu", children: [_jsxs("span", { children: [_jsx("strong", { children: session?.user.fullName }), _jsx("small", { children: session?.roles.join(' · ') })] }), _jsx("button", { type: "button", onClick: handleLogout, children: "Cerrar sesi\u00F3n" })] })] }), _jsx("main", { className: "hotel-main", children: _jsx(Outlet, {}) })] }));
}
