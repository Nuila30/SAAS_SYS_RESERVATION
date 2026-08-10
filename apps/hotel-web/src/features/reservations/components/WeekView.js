import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { addDays, overlapsDay, startOfWeek, toYmd } from '@/shared/lib/dates';
export function WeekView({ date, rooms, reservations, today, onSelectDay }) {
    const start = startOfWeek(date);
    const days = Array.from({ length: 7 }, (_, index) => toYmd(addDays(start, index)));
    return (_jsx("section", { className: "period-grid period-grid--week", children: days.map((day) => {
            const active = reservations.filter((reservation) => overlapsDay(reservation.checkIn, reservation.checkOut, day));
            const occupied = active.filter((reservation) => reservation.status === 'occupied' || reservation.reservationStatus === 'checked_in').length;
            const arrivals = active.filter((reservation) => reservation.checkIn === day).length;
            const guests = active.reduce((total, reservation) => total + reservation.guests, 0);
            return (_jsxs("button", { type: "button", className: `period-card${day === today ? ' is-today' : ''}`, onClick: () => onSelectDay(day), children: [_jsxs("header", { children: [_jsx("span", { children: new Intl.DateTimeFormat('es-SV', { weekday: 'long' }).format(new Date(`${day}T12:00:00`)) }), _jsx("strong", { children: day.slice(-2) })] }), _jsxs("dl", { children: [_jsxs("div", { children: [_jsx("dt", { children: "Reservadas" }), _jsxs("dd", { children: [active.length, "/", rooms.length] })] }), _jsxs("div", { children: [_jsx("dt", { children: "Ocupadas" }), _jsx("dd", { children: occupied })] }), _jsxs("div", { children: [_jsx("dt", { children: "Entradas" }), _jsx("dd", { children: arrivals })] }), _jsxs("div", { children: [_jsx("dt", { children: "Hu\u00E9spedes" }), _jsx("dd", { children: guests })] })] })] }, day));
        }) }));
}
