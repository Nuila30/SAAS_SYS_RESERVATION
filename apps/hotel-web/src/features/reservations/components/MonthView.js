import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { addDays, overlapsDay, startOfMonth, startOfNextMonth, toYmd } from '@/shared/lib/dates';
export function MonthView({ date, rooms, reservations, today, onSelectDay }) {
    const first = startOfMonth(date);
    const gridStart = addDays(first, -first.getDay());
    const monthEnd = startOfNextMonth(date);
    const endOffset = monthEnd.getDay() === 0 ? 0 : 7 - monthEnd.getDay();
    const daysCount = Math.round((monthEnd.getTime() - gridStart.getTime()) / 86_400_000) + endOffset;
    const days = Array.from({ length: daysCount }, (_, index) => toYmd(addDays(gridStart, index)));
    const month = date.getMonth();
    return (_jsxs("section", { className: "month-grid", children: [['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((label) => (_jsx("div", { className: "month-weekday", children: label }, label))), days.map((day) => {
                const dayDate = new Date(`${day}T12:00:00`);
                const active = reservations.filter((reservation) => overlapsDay(reservation.checkIn, reservation.checkOut, day));
                const arrivals = active.filter((reservation) => reservation.checkIn === day).length;
                return (_jsxs("button", { type: "button", className: `month-cell${dayDate.getMonth() !== month ? ' is-outside' : ''}${day === today ? ' is-today' : ''}`, onClick: () => onSelectDay(day), children: [_jsx("strong", { children: dayDate.getDate() }), _jsxs("span", { children: [active.length, "/", rooms.length, " reservadas"] }), arrivals > 0 && _jsxs("small", { children: [arrivals, " entrada(s)"] })] }, day));
            })] }));
}
