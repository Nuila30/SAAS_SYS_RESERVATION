import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const statusLabel = (reservation, room) => {
    if (reservation?.status === 'occupied' || reservation?.reservationStatus === 'checked_in')
        return 'Ocupada';
    if (reservation?.reservationStatus === 'confirmed')
        return 'Confirmada';
    if (reservation?.reservationStatus === 'preassigned')
        return 'Preasignada';
    if (room.status === 'maintenance')
        return 'Mantenimiento';
    if (room.status === 'cleaning')
        return 'Limpieza';
    if (room.status === 'out_of_service')
        return 'Fuera de servicio';
    return 'Disponible';
};
export function RoomCard({ room, reservation, canCreate, canEdit, canMove, onOpen, onMove }) {
    const dropEligible = !reservation && canMove && room.status !== 'out_of_service' && room.status !== 'maintenance';
    const actionable = reservation ? canEdit : canCreate && room.status !== 'out_of_service' && room.status !== 'maintenance';
    return (_jsx("article", { className: `room-card room-card--${reservation?.status ?? room.status}`, draggable: Boolean(reservation && canMove), onDragStart: (event) => {
            if (!reservation || !canMove)
                return;
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('application/x-reservation', JSON.stringify({
                reservationPublicId: reservation.publicId,
                reservationRoomPublicId: reservation.reservationRoomPublicId,
            }));
        }, onDragOver: (event) => {
            if (dropEligible)
                event.preventDefault();
        }, onDrop: (event) => {
            if (!dropEligible)
                return;
            event.preventDefault();
            try {
                const payload = JSON.parse(event.dataTransfer.getData('application/x-reservation'));
                onMove(payload, room);
            }
            catch {
                // La validación final se realiza en el backend.
            }
        }, children: _jsxs("button", { type: "button", className: "room-card__button", onClick: onOpen, disabled: !actionable, children: [_jsxs("header", { children: [_jsx("span", { className: "room-number", children: room.number }), _jsx("span", { className: "status-pill", children: statusLabel(reservation, room) })] }), _jsx("p", { className: "room-type", children: room.type.name }), reservation ? (_jsxs("div", { className: "room-summary", children: [_jsx("strong", { children: reservation.guest.name || 'Huésped sin nombre' }), _jsxs("span", { children: [reservation.checkIn, " \u2192 ", reservation.checkOut] }), _jsxs("small", { children: [reservation.guests, " hu\u00E9sped(es) \u00B7 ", reservation.ratePlan ?? 'Tarifa manual'] })] })) : (_jsxs("div", { className: "room-empty", children: [_jsx("span", { children: room.floor ? `Piso ${room.floor}` : 'Sin reserva para este día' }), actionable && _jsx("small", { children: "Selecciona para crear una reserva" })] }))] }) }));
}
