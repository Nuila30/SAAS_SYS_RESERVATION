export function normalizeText(value: string | null | undefined): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim();
}

export function reservationSearchText(input: {
  guestName?: string | null;
  phone?: string | null;
  roomNumber?: string | null;
  roomType?: string | null;
  confirmationCode?: string | null;
}): string {
  return normalizeText([
    input.guestName,
    input.phone,
    input.roomNumber,
    input.roomType,
    input.confirmationCode,
  ].join(' '));
}
