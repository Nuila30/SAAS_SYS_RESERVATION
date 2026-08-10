import type { CalendarReservation, HotelRoom } from '@saas/contracts';
import { addDays, overlapsDay, startOfMonth, startOfNextMonth, toYmd } from '@/shared/lib/dates';

interface MonthViewProps {
  date: Date;
  rooms: HotelRoom[];
  reservations: CalendarReservation[];
  today: string;
  onSelectDay: (date: string) => void;
}

export function MonthView({ date, rooms, reservations, today, onSelectDay }: MonthViewProps) {
  const first = startOfMonth(date);
  const gridStart = addDays(first, -first.getDay());
  const monthEnd = startOfNextMonth(date);
  const endOffset = monthEnd.getDay() === 0 ? 0 : 7 - monthEnd.getDay();
  const daysCount = Math.round((monthEnd.getTime() - gridStart.getTime()) / 86_400_000) + endOffset;
  const days = Array.from({ length: daysCount }, (_, index) => toYmd(addDays(gridStart, index)));
  const month = date.getMonth();

  return (
    <section className="month-grid">
      {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((label) => (
        <div className="month-weekday" key={label}>{label}</div>
      ))}
      {days.map((day) => {
        const dayDate = new Date(`${day}T12:00:00`);
        const active = reservations.filter((reservation) => overlapsDay(reservation.checkIn, reservation.checkOut, day));
        const arrivals = active.filter((reservation) => reservation.checkIn === day).length;
        return (
          <button
            key={day}
            type="button"
            className={`month-cell${dayDate.getMonth() !== month ? ' is-outside' : ''}${day === today ? ' is-today' : ''}`}
            onClick={() => onSelectDay(day)}
          >
            <strong>{dayDate.getDate()}</strong>
            <span>{active.length}/{rooms.length} reservadas</span>
            {arrivals > 0 && <small>{arrivals} entrada(s)</small>}
          </button>
        );
      })}
    </section>
  );
}
