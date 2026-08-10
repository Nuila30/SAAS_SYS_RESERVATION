import type { CalendarReservation, HotelRoom } from '@saas/contracts';
import { addDays, overlapsDay, startOfWeek, toYmd } from '@/shared/lib/dates';

interface WeekViewProps {
  date: Date;
  rooms: HotelRoom[];
  reservations: CalendarReservation[];
  today: string;
  onSelectDay: (date: string) => void;
}

export function WeekView({ date, rooms, reservations, today, onSelectDay }: WeekViewProps) {
  const start = startOfWeek(date);
  const days = Array.from({ length: 7 }, (_, index) => toYmd(addDays(start, index)));

  return (
    <section className="period-grid period-grid--week">
      {days.map((day) => {
        const active = reservations.filter((reservation) => overlapsDay(reservation.checkIn, reservation.checkOut, day));
        const occupied = active.filter((reservation) => reservation.status === 'occupied' || reservation.reservationStatus === 'checked_in').length;
        const arrivals = active.filter((reservation) => reservation.checkIn === day).length;
        const guests = active.reduce((total, reservation) => total + reservation.guests, 0);
        return (
          <button key={day} type="button" className={`period-card${day === today ? ' is-today' : ''}`} onClick={() => onSelectDay(day)}>
            <header>
              <span>{new Intl.DateTimeFormat('es-SV', { weekday: 'long' }).format(new Date(`${day}T12:00:00`))}</span>
              <strong>{day.slice(-2)}</strong>
            </header>
            <dl>
              <div><dt>Reservadas</dt><dd>{active.length}/{rooms.length}</dd></div>
              <div><dt>Ocupadas</dt><dd>{occupied}</dd></div>
              <div><dt>Entradas</dt><dd>{arrivals}</dd></div>
              <div><dt>Huéspedes</dt><dd>{guests}</dd></div>
            </dl>
          </button>
        );
      })}
    </section>
  );
}
