import type { ReservationRangeQuery } from './reservations.api';

export const reservationsKeys = {
  all: ['reservations'] as const,
  windows: () => [...reservationsKeys.all, 'window'] as const,
  window: (query: ReservationRangeQuery) => [...reservationsKeys.windows(), query] as const,
};
