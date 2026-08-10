import { useMemo, useState } from 'react';
import type { CalendarReservation, HotelRoom } from '@saas/contracts';
import { useAuth } from '@/app/providers/AuthProvider';
import { useHotel } from '@/app/providers/HotelProvider';
import { ErrorState } from '@/shared/components/ErrorState';
import {
  fromYmd,
  rangeForView,
  shiftDate,
  todayInTimezone,
  toYmd,
  type CalendarView,
} from '@/shared/lib/dates';
import { CalendarToolbar } from '../components/CalendarToolbar';
import { DayView } from '../components/DayView';
import { MonthView } from '../components/MonthView';
import { ReportSheet } from '../components/ReportSheet';
import { ReservationModal } from '../components/ReservationModal';
import { WeekView } from '../components/WeekView';
import { useReservationMutations, useReservations } from '../hooks/useReservations';

interface Selection {
  room: HotelRoom;
  reservation: CalendarReservation | null;
}

export function CalendarPage() {
  const { session } = useAuth();
  const hotel = useHotel();
  const today = todayInTimezone(hotel.hotel.timezone);
  const [date, setDate] = useState(today);
  const [view, setView] = useState<CalendarView>('day');
  const [search, setSearch] = useState('');
  const [branchPublicId, setBranchPublicId] = useState('');
  const [selection, setSelection] = useState<Selection | null>(null);
  const range = rangeForView(fromYmd(date), view);
  const reservationsQuery = useReservations({
    ...range,
    ...(branchPublicId ? { branchPublicId } : {}),
  });
  const mutations = useReservationMutations();

  const rooms = useMemo(
    () => hotel.rooms.filter((room) => !branchPublicId || room.branchPublicId === branchPublicId),
    [hotel.rooms, branchPublicId],
  );
  const reservations = (reservationsQuery.data ?? []).filter(
    (reservation) => !['cancelled', 'no_show'].includes(reservation.reservationStatus),
  );
  const capabilities = session?.capabilities;

  const selectDay = (value: string) => {
    setDate(value);
    setView('day');
  };

  const move = async (
    payload: { reservationPublicId: string; reservationRoomPublicId: string },
    room: HotelRoom,
  ) => {
    if (!capabilities?.canMoveReservations) return;
    if (!window.confirm(`¿Mover la reserva a la habitación ${room.number}?`)) return;
    try {
      await mutations.move.mutateAsync({ ...payload, roomPublicId: room.publicId });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'No se pudo mover la reserva.');
    }
  };

  const preassignedToday = reservations.filter(
    (reservation) => reservation.checkIn === today && reservation.reservationStatus === 'preassigned',
  );
  const canSendWhatsapp = view === 'day' && date === today && preassignedToday.length > 0;

  const sendWhatsapp = () => {
    if (!canSendWhatsapp) return;
    const grouped = new Map<string, string[]>();
    preassignedToday.forEach((reservation) => {
      const key = reservation.room.type || 'Otras';
      grouped.set(key, [...(grouped.get(key) ?? []), reservation.room.number]);
    });
    const lines = [`Preasignadas para HOY (${today})`];
    grouped.forEach((roomNumbers, type) => {
      lines.push(`• ${type}: ${roomNumbers.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(', ')}`);
    });
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  };

  const title = view === 'day'
    ? new Intl.DateTimeFormat(hotel.hotel.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(fromYmd(date))
    : view === 'week'
      ? `Semana del ${range.from} al ${range.to}`
      : new Intl.DateTimeFormat(hotel.hotel.locale, { month: 'long', year: 'numeric' }).format(fromYmd(date));

  return (
    <>
      <section className="calendar-page">
        <div className="page-heading no-print">
          <div><small>CALENDARIO DE RESERVAS</small><h1>{title}</h1></div>
          <span>{rooms.length} habitación(es)</span>
        </div>

        <CalendarToolbar
          date={date}
          view={view}
          search={search}
          branchPublicId={branchPublicId}
          branches={hotel.branches}
          canExport={Boolean(capabilities?.canExportReports)}
          canSendWhatsapp={canSendWhatsapp}
          onDateChange={setDate}
          onViewChange={setView}
          onSearchChange={setSearch}
          onBranchChange={setBranchPublicId}
          onPrevious={() => setDate(toYmd(shiftDate(fromYmd(date), view, -1)))}
          onNext={() => setDate(toYmd(shiftDate(fromYmd(date), view, 1)))}
          onToday={() => setDate(today)}
          onPrint={() => window.print()}
          onWhatsapp={sendWhatsapp}
        />

        {reservationsQuery.isError && <ErrorState message={reservationsQuery.error.message} />}
        {reservationsQuery.isFetching && <div className="calendar-loading no-print">Actualizando…</div>}

        {!reservationsQuery.isError && view === 'day' && (
          <DayView
            date={date}
            rooms={rooms}
            reservations={reservations}
            search={search}
            canCreate={Boolean(capabilities?.canCreateReservations)}
            canEdit={Boolean(capabilities?.canEditReservations)}
            canMove={Boolean(capabilities?.canMoveReservations)}
            onOpen={(room, reservation) => setSelection({ room, reservation })}
            onMove={move}
          />
        )}
        {!reservationsQuery.isError && view === 'week' && (
          <WeekView date={fromYmd(date)} rooms={rooms} reservations={reservations} today={today} onSelectDay={selectDay} />
        )}
        {!reservationsQuery.isError && view === 'month' && (
          <MonthView date={fromYmd(date)} rooms={rooms} reservations={reservations} today={today} onSelectDay={selectDay} />
        )}
      </section>

      <ReservationModal
        open={selection !== null}
        room={selection?.room ?? null}
        reservation={selection?.reservation ?? null}
        hotel={hotel}
        initialDate={date}
        canCreate={Boolean(capabilities?.canCreateReservations)}
        canEdit={Boolean(capabilities?.canEditReservations)}
        canCancel={Boolean(capabilities?.canCancelReservations)}
        onClose={() => setSelection(null)}
        onSaved={() => undefined}
      />

      <ReportSheet hotel={hotel} date={date} rooms={rooms} reservations={reservations} />
    </>
  );
}
