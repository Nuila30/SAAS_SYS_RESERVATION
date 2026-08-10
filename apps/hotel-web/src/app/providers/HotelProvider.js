import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useContext, useEffect } from 'react';
import { useHotelBootstrap } from '@/features/hotel/hooks/useHotelBootstrap';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingScreen } from '@/shared/components/LoadingScreen';
const HotelContext = createContext(null);
export function HotelProvider({ children }) {
    const bootstrap = useHotelBootstrap();
    useEffect(() => {
        if (!bootstrap.data)
            return;
        const root = document.documentElement;
        if (bootstrap.data.branding.primaryColor) {
            root.style.setProperty('--brand-primary', bootstrap.data.branding.primaryColor);
        }
        if (bootstrap.data.branding.secondaryColor) {
            root.style.setProperty('--brand-secondary', bootstrap.data.branding.secondaryColor);
        }
        return () => {
            root.style.removeProperty('--brand-primary');
            root.style.removeProperty('--brand-secondary');
        };
    }, [bootstrap.data]);
    if (bootstrap.isPending)
        return _jsx(LoadingScreen, { label: "Cargando configuraci\u00F3n del hotel\u2026" });
    if (bootstrap.isError)
        return _jsx(ErrorState, { message: bootstrap.error.message });
    if (!bootstrap.data)
        return _jsx(ErrorState, { message: "La configuraci\u00F3n del hotel no est\u00E1 disponible." });
    return _jsx(HotelContext.Provider, { value: bootstrap.data, children: children });
}
export function useHotel() {
    const context = useContext(HotelContext);
    if (!context)
        throw new Error('useHotel debe utilizarse dentro de HotelProvider.');
    return context;
}
