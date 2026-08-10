export function fromYmd(value) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, 0, 0, 0, 0);
}
export function toYmd(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
export function addDays(date, amount) {
    const next = new Date(date);
    next.setDate(next.getDate() + amount);
    return next;
}
export function startOfWeek(date) {
    return addDays(date, -date.getDay());
}
export function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}
export function startOfNextMonth(date) {
    return new Date(date.getFullYear(), date.getMonth() + 1, 1);
}
export function rangeForView(date, view) {
    if (view === 'day') {
        return { from: toYmd(date), to: toYmd(addDays(date, 1)) };
    }
    if (view === 'week') {
        const from = startOfWeek(date);
        return { from: toYmd(from), to: toYmd(addDays(from, 7)) };
    }
    return { from: toYmd(startOfMonth(date)), to: toYmd(startOfNextMonth(date)) };
}
export function shiftDate(date, view, direction) {
    if (view === 'day')
        return addDays(date, direction);
    if (view === 'week')
        return addDays(date, direction * 7);
    return new Date(date.getFullYear(), date.getMonth() + direction, 1);
}
export function todayInTimezone(timezone) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());
    const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${value.year}-${value.month}-${value.day}`;
}
export function overlapsDay(checkIn, checkOut, day) {
    return checkIn <= day && day < checkOut;
}
export function overlapsRange(checkIn, checkOut, from, to) {
    return checkIn < to && checkOut > from;
}
export function formatLongDate(ymd, locale = 'es-SV') {
    return new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(fromYmd(ymd));
}
export function nightsBetween(checkIn, checkOut) {
    return Math.max(1, Math.round((fromYmd(checkOut).getTime() - fromYmd(checkIn).getTime()) / 86_400_000));
}
