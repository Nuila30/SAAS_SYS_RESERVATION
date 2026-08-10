import type { CalendarReservation, HotelBootstrap, HotelRoom } from '@saas/contracts';
import { formatLongDate, overlapsDay } from '@/shared/lib/dates';

interface ReportSheetProps {
  hotel: HotelBootstrap;
  date: string;
  rooms: HotelRoom[];
  reservations: CalendarReservation[];
}

export function ReportSheet({ hotel, date, rooms, reservations }: ReportSheetProps) {
  const active = reservations
    .filter((reservation) => overlapsDay(reservation.checkIn, reservation.checkOut, date))
    .sort((a, b) => a.room.number.localeCompare(b.room.number, undefined, { numeric: true }));
  const occupied = active.filter((reservation) => reservation.status === 'occupied' || reservation.reservationStatus === 'checked_in').length;
  const arrivals = active.filter((reservation) => reservation.checkIn === date).length;
  const guests = active.reduce((total, reservation) => total + reservation.guests, 0);

  return (
    <section className="report-sheet print-only">
      <header className="report-header">
        {hotel.branding.logoUrl && <img src={hotel.branding.logoUrl} alt={hotel.branding.logoAltText ?? hotel.branding.displayName} />}
        <div>
          <h1>{hotel.branding.displayName}</h1>
          <p>Reporte diario de habitaciones</p>
          <strong>{formatLongDate(date, hotel.hotel.locale)}</strong>
        </div>
      </header>

      <div className="report-stats">
        <div><span>Habitaciones</span><strong>{rooms.length}</strong></div>
        <div><span>Reservadas</span><strong>{active.length}</strong></div>
        <div><span>Ocupadas</span><strong>{occupied}</strong></div>
        <div><span>Entradas</span><strong>{arrivals}</strong></div>
        <div><span>Huéspedes</span><strong>{guests}</strong></div>
      </div>

      <table className="report-table">
        <thead>
          <tr><th>Hab.</th><th>Tipo</th><th>Huésped</th><th>Entrada</th><th>Salida</th><th>Personas</th><th>Estado</th><th>Notas</th></tr>
        </thead>
        <tbody>
          {active.map((reservation) => (
            <tr key={reservation.reservationRoomPublicId}>
              <td>{reservation.room.number}</td>
              <td>{reservation.room.type}</td>
              <td>{reservation.guest.name || '—'}</td>
              <td>{reservation.checkIn}</td>
              <td>{reservation.checkOut}</td>
              <td>{reservation.guests}</td>
              <td>{reservation.reservationStatus}</td>
              <td>{reservation.notes || '—'}</td>
            </tr>
          ))}
          {active.length === 0 && <tr><td colSpan={8}>No hay reservaciones para esta fecha.</td></tr>}
        </tbody>
      </table>

      <footer>{hotel.branding.reportFooterText ?? `Generado por ${hotel.branding.displayName}`}</footer>
    </section>
  );
}
