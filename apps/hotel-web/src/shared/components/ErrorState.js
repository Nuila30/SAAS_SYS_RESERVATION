import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function ErrorState({ title = 'No se pudo cargar', message }) {
    return (_jsxs("section", { className: "error-state", role: "alert", children: [_jsx("strong", { children: title }), _jsx("p", { children: message })] }));
}
