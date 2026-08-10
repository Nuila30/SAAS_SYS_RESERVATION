import type { CalendarReservation, HotelRoom } from '@saas/contracts';

interface RoomCardProps {
  room: HotelRoom;
  reservation: CalendarReservation | null;
  canCreate: boolean;
  canEdit: boolean;
  canMove: boolean;
  onOpen: () => void;
  onMove: (payload: { reservationPublicId: string; reservationRoomPublicId: string }, room: HotelRoom) => void;
}

const statusLabel = (reservation: CalendarReservation | null, room: HotelRoom) => {
  if (reservation?.status === 'occupied' || reservation?.reservationStatus === 'checked_in') return 'Ocupada';
  if (reservation?.reservationStatus === 'confirmed') return 'Confirmada';
  if (reservation?.reservationStatus === 'preassigned') return 'Preasignada';
  if (room.status === 'maintenance') return 'Mantenimiento';
  if (room.status === 'cleaning') return 'Limpieza';
  if (room.status === 'out_of_service') return 'Fuera de servicio';
  return 'Disponible';
};

export function RoomCard({ room, reservation, canCreate, canEdit, canMove, onOpen, onMove }: RoomCardProps) {
  const dropEligible = !reservation && canMove && room.status !== 'out_of_service' && room.status !== 'maintenance';
  const actionable = reservation ? canEdit : canCreate && room.status !== 'out_of_service' && room.status !== 'maintenance';

  return (
    <article
      className={`room-card room-card--${reservation?.status ?? room.status}`}
      draggable={Boolean(reservation && canMove)}
      onDragStart={(event) => {
        if (!reservation || !canMove) return;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('application/x-reservation', JSON.stringify({
          reservationPublicId: reservation.publicId,
          reservationRoomPublicId: reservation.reservationRoomPublicId,
        }));
      }}
      onDragOver={(event) => {
        if (dropEligible) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!dropEligible) return;
        event.preventDefault();
        try {
          const payload = JSON.parse(event.dataTransfer.getData('application/x-reservation')) as {
            reservationPublicId: string;
            reservationRoomPublicId: string;
          };
          onMove(payload, room);
        } catch {
          // La validación final se realiza en el backend.
        }
      }}
    >
      <button type="button" className="room-card__button" onClick={onOpen} disabled={!actionable}>
        <header>
          <span className="room-number">{room.number}</span>
          <span className="status-pill">{statusLabel(reservation, room)}</span>
        </header>
        <p className="room-type">{room.type.name}</p>
        {reservation ? (
          <div className="room-summary">
            <strong>{reservation.guest.name || 'Huésped sin nombre'}</strong>
            <span>{reservation.checkIn} → {reservation.checkOut}</span>
            <small>{reservation.guests} huésped(es) · {reservation.ratePlan ?? 'Tarifa manual'}</small>
          </div>
        ) : (
          <div className="room-empty">
            <span>{room.floor ? `Piso ${room.floor}` : 'Sin reserva para este día'}</span>
            {actionable && <small>Selecciona para crear una reserva</small>}
          </div>
        )}
      </button>
    </article>
  );
}
