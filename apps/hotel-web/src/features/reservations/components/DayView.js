import { jsx as _jsx } from "react/jsx-runtime";
import { overlapsDay } from '@/shared/lib/dates';
import { normalizeText, reservationSearchText } from '@/shared/lib/text';
import { RoomCard } from './RoomCard';
export function DayView(props) {
    const query = normalizeText(props.search);
    const visibleRooms = props.rooms.filter((room) => {
        const reservation = props.reservations.find((item) => item.room.publicId === room.publicId && overlapsDay(item.checkIn, item.checkOut, props.date));
        if (!query)
            return true;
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
        return _jsx("div", { className: "empty-calendar", children: "No hay habitaciones que coincidan con la b\u00FAsqueda." });
    }
    return (_jsx("section", { className: "rooms-grid", "aria-label": `Habitaciones del ${props.date}`, children: visibleRooms.map((room) => {
            const reservation = props.reservations.find((item) => item.room.publicId === room.publicId && overlapsDay(item.checkIn, item.checkOut, props.date)) ?? null;
            return (_jsx(RoomCard, { room: room, reservation: reservation, canCreate: props.canCreate, canEdit: props.canEdit, canMove: props.canMove, onOpen: () => props.onOpen(room, reservation), onMove: props.onMove }, room.publicId));
        }) }));
}
