export function normalizeText(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('es')
        .trim();
}
export function reservationSearchText(input) {
    return normalizeText([
        input.guestName,
        input.phone,
        input.roomNumber,
        input.roomType,
        input.confirmationCode,
    ].join(' '));
}
