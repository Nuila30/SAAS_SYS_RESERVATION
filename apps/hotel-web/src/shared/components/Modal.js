import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect } from 'react';
export function Modal({ title, open, onClose, wide = false, children }) {
    useEffect(() => {
        if (!open)
            return;
        const onKeyDown = (event) => {
            if (event.key === 'Escape')
                onClose();
        };
        document.body.classList.add('modal-open');
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.classList.remove('modal-open');
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open, onClose]);
    if (!open)
        return null;
    return (_jsxs("div", { className: "modal", role: "presentation", children: [_jsx("button", { className: "modal__backdrop", "aria-label": "Cerrar", onClick: onClose }), _jsxs("section", { className: `modal__panel${wide ? ' modal__panel--wide' : ''}`, role: "dialog", "aria-modal": "true", "aria-label": title, children: [_jsxs("header", { className: "modal__header", children: [_jsx("h2", { children: title }), _jsx("button", { className: "icon-button", type: "button", onClick: onClose, "aria-label": "Cerrar", children: "\u00D7" })] }), _jsx("div", { className: "modal__content", children: children })] })] }));
}
