import { createContext, useContext, useEffect, type PropsWithChildren } from 'react';
import type { HotelBootstrap } from '@saas/contracts';
import { useHotelBootstrap } from '@/features/hotel/hooks/useHotelBootstrap';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingScreen } from '@/shared/components/LoadingScreen';

const HotelContext = createContext<HotelBootstrap | null>(null);

export function HotelProvider({ children }: PropsWithChildren) {
  const bootstrap = useHotelBootstrap();

  useEffect(() => {
    if (!bootstrap.data) return;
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

  if (bootstrap.isPending) return <LoadingScreen label="Cargando configuración del hotel…" />;
  if (bootstrap.isError) return <ErrorState message={bootstrap.error.message} />;
  if (!bootstrap.data) return <ErrorState message="La configuración del hotel no está disponible." />;

  return <HotelContext.Provider value={bootstrap.data}>{children}</HotelContext.Provider>;
}

export function useHotel() {
  const context = useContext(HotelContext);
  if (!context) throw new Error('useHotel debe utilizarse dentro de HotelProvider.');
  return context;
}
