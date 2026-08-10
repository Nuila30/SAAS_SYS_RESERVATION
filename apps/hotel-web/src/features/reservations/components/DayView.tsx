import type { CalendarReservation, HotelRoom } from '@saas/contracts';
import { overlapsDay } from '@/shared/lib/dates';
import { normalizeText, reservationSearchText } from '@/shared/lib/text';
import { RoomCard } from './RoomCard';

interface MovePayload {
  reservationPublicId: string;
  reservationRoomPublicId: string;
}

interface DayViewProps {
  date: string;
  rooms: HotelRoom[];
  reservations: CalendarReservation[];
  search: string;
  canCreate: boolean;
  canEdit: boolean;
  canMove: boolean;
  onOpen: (room: HotelRoom, reservation: CalendarReservation | null) => void;
  onMove: (payload: MovePayload, room: HotelRoom) => void;
}

export function DayView(props: DayViewProps) {
  const query = normalizeText(props.search);
  const visibleRooms = props.rooms.filter((room) => {
    const reservation = props.reservations.find(
      (item) => item.room.publicId === room.publicId && overlapsDay(item.checkIn, item.checkOut, props.date),
    );
    if (!query) return true;
    const haystack = reservationSearchText({
      guestName: reservation?.guest.name,
      phone: reservation?.guest.phone,
      roomNumber: room.number,
      roomType: room.type.name,
      confirmationCode: reservation?.confirmationCode,
    });
    return haystack.includes(query);
  });

  if (visibleRooms.length === 0) {
    return <div className="empty-calendar">No hay habitaciones que coincidan con la búsqueda.</div>;
  }

  return (
    <section className="rooms-grid" aria-label={`Habitaciones del ${props.date}`}>
      {visibleRooms.map((room) => {
        const reservation = props.reservations.find(
          (item) => item.room.publicId === room.publicId && overlapsDay(item.checkIn, item.checkOut, props.date),
        ) ?? null;
        return (
          <RoomCard
            key={room.publicId}
            room={room}
            reservation={reservation}
            canCreate={props.canCreate}
            canEdit={props.canEdit}
            canMove={props.canMove}
            onOpen={() => props.onOpen(room, reservation)}
            onMove={props.onMove}
          />
        );
      })}
    </section>
  );
}
