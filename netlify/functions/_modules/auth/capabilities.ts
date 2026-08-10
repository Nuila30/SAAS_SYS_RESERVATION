export interface HotelCapabilities {
  canViewReservations: boolean;
  canCreateReservations: boolean;
  canEditReservations: boolean;
  canCancelReservations: boolean;
  canMoveReservations: boolean;
  canExportReports: boolean;
  canManageUsers: boolean;
}

const hasAny = (roles: string[], accepted: string[]) =>
  roles.some((role) => accepted.includes(role));

export function getHotelCapabilities(roles: string[]): HotelCapabilities {
  const reservationEditors = ['admin', 'hotel_admin', 'receptionist'];
  const reservationReaders = [
    ...reservationEditors,
    'recamarera',
    'housekeeping',
    'maintenance',
  ];

  return {
    canViewReservations: hasAny(roles, reservationReaders),
    canCreateReservations: hasAny(roles, reservationEditors),
    canEditReservations: hasAny(roles, reservationEditors),
    canCancelReservations: hasAny(roles, ['admin', 'hotel_admin', 'receptionist']),
    canMoveReservations: hasAny(roles, reservationEditors),
    canExportReports: hasAny(roles, reservationReaders),
    canManageUsers: hasAny(roles, ['admin', 'hotel_admin']),
  };
}
