export type CalendarView = 'day' | 'week' | 'month';

export function fromYmd(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, 0, 0, 0, 0);
}

export function toYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function startOfWeek(date: Date): Date {
  return addDays(date, -date.getDay());
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function startOfNextMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 1);
}

export function rangeForView(date: Date, view: CalendarView) {
  if (view === 'day') {
    return { from: toYmd(date), to: toYmd(addDays(date, 1)) };
  }
  if (view === 'week') {
    const from = startOfWeek(date);
    return { from: toYmd(from), to: toYmd(addDays(from, 7)) };
  }
  return { from: toYmd(startOfMonth(date)), to: toYmd(startOfNextMonth(date)) };
}

export function shiftDate(date: Date, view: CalendarView, direction: -1 | 1): Date {
  if (view === 'day') return addDays(date, direction);
  if (view === 'week') return addDays(date, direction * 7);
  return new Date(date.getFullYear(), date.getMonth() + direction, 1);
}

export function todayInTimezone(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function overlapsDay(checkIn: string, checkOut: string, day: string): boolean {
  return checkIn <= day && day < checkOut;
}

export function overlapsRange(checkIn: string, checkOut: string, from: string, to: string): boolean {
  return checkIn < to && checkOut > from;
}

export function formatLongDate(ymd: string, locale = 'es-SV'): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(fromYmd(ymd));
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.max(1, Math.round((fromYmd(checkOut).getTime() - fromYmd(checkIn).getTime()) / 86_400_000));
}
