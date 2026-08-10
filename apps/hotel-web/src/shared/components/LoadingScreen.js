import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function LoadingScreen({ label = 'Cargando…' }) {
    return (_jsxs("main", { className: "centered-screen", role: "status", "aria-live": "polite", children: [_jsx("span", { className: "spinner", "aria-hidden": "true" }), _jsx("p", { children: label })] }));
}
