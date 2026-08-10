import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/app/providers/AuthProvider';
import { login } from '../api/auth.api';
export function LoginPage() {
    const { session, refreshSession } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const destination = location.state?.from ?? '/calendar';
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [hotelOptions, setHotelOptions] = useState([]);
    const loginMutation = useMutation({
        mutationFn: login,
        onSuccess: async (result) => {
            if (!result.success) {
                setHotelOptions(result.hotels);
                return;
            }
            await refreshSession();
            navigate(destination, { replace: true });
        },
    });
    useEffect(() => {
        if (identifier || password)
            setHotelOptions([]);
    }, [identifier, password]);
    if (session)
        return _jsx(Navigate, { to: "/calendar", replace: true });
    const submit = (event) => {
        event.preventDefault();
        loginMutation.mutate({ identifier: identifier.trim(), password });
    };
    const selectHotel = (hotelPublicId) => {
        loginMutation.mutate({ identifier: identifier.trim(), password, hotelPublicId });
    };
    return (_jsxs("main", { className: "login-page", children: [_jsx("section", { className: "login-visual", "aria-hidden": "true", children: _jsxs("div", { className: "login-visual__overlay", children: [_jsx("span", { children: "Gesti\u00F3n hotelera" }), _jsx("h1", { children: "Reservas claras, operaci\u00F3n ordenada." }), _jsx("p", { children: "Accede \u00FAnicamente al hotel y a las sucursales asignadas a tu usuario." })] }) }), _jsx("section", { className: "login-panel", children: _jsxs("div", { className: "login-card", children: [_jsxs("div", { className: "login-brand", children: [_jsx("span", { children: "SH" }), _jsx("strong", { children: "SaaS Hotelero" })] }), _jsx("h2", { children: "Iniciar sesi\u00F3n" }), _jsx("p", { className: "muted", children: "Ingresa tu usuario o correo. La sesi\u00F3n se protege mediante una cookie HttpOnly." }), _jsxs("form", { onSubmit: submit, className: "stack-form", children: [_jsxs("label", { children: ["Usuario o correo", _jsx("input", { autoComplete: "username", value: identifier, onChange: (event) => setIdentifier(event.target.value), required: true })] }), _jsxs("label", { children: ["Contrase\u00F1a", _jsxs("span", { className: "password-field", children: [_jsx("input", { type: showPassword ? 'text' : 'password', autoComplete: "current-password", value: password, onChange: (event) => setPassword(event.target.value), required: true }), _jsx("button", { type: "button", onClick: () => setShowPassword((value) => !value), children: showPassword ? 'Ocultar' : 'Mostrar' })] })] }), loginMutation.isError && (_jsx("div", { className: "form-error", role: "alert", children: loginMutation.error.message })), _jsx("button", { className: "button button-primary", disabled: loginMutation.isPending, children: loginMutation.isPending ? 'Validando…' : 'Entrar' })] }), hotelOptions.length > 0 && (_jsxs("div", { className: "hotel-selection", children: [_jsx("strong", { children: "Selecciona el hotel" }), _jsx("p", { children: "Tu usuario pertenece a m\u00E1s de una cuenta." }), _jsx("div", { children: hotelOptions.map((hotel) => (_jsxs("button", { type: "button", onClick: () => selectHotel(hotel.publicId), children: [_jsx("span", { children: hotel.name }), _jsx("small", { children: hotel.roles.join(', ') })] }, hotel.publicId))) })] }))] }) })] }));
}
