import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/shared/components/Modal';
import { addDays, fromYmd, toYmd } from '@/shared/lib/dates';
import { findSuggestedNightlyRate } from '../lib/pricing';
import { useReservationMutations } from '../hooks/useReservations';
const emptyState = (room, initialDate = '') => ({
    roomPublicId: room?.publicId ?? '',
    ratePlanPublicId: '',
    guestName: '',
    phone: '',
    email: '',
    checkIn: initialDate,
    checkOut: initialDate ? toYmd(addDays(fromYmd(initialDate), 1)) : '',
    adults: 1,
    children: 0,
    nightlyRate: room ? String(room.type.basePrice) : '0',
    notes: '',
    status: 'preassigned',
});
export function ReservationModal(props) {
    const mutations = useReservationMutations();
    const [form, setForm] = useState(() => emptyState(props.room, props.initialDate));
    const [error, setError] = useState('');
    const [rateTouched, setRateTouched] = useState(false);
    const editing = Boolean(props.reservation);
    const pending = mutations.create.isPending || mutations.update.isPending || mutations.cancel.isPending;
    useEffect(() => {
        if (!props.open)
            return;
        setError('');
        setRateTouched(false);
        if (!props.reservation) {
            setForm(emptyState(props.room, props.initialDate));
            return;
        }
        const matchingPlan = props.hotel.ratePlans.find((plan) => plan.name === props.reservation?.ratePlan || plan.code === props.reservation?.ratePlan);
        setForm({
            roomPublicId: props.reservation.room.publicId,
            ratePlanPublicId: matchingPlan?.publicId ?? '',
            guestName: props.reservation.guest.name ?? '',
            phone: props.reservation.guest.phone ?? '',
            email: props.reservation.guest.email ?? '',
            checkIn: props.reservation.checkIn,
            checkOut: props.reservation.checkOut,
            adults: props.reservation.adults,
            children: props.reservation.children,
            nightlyRate: String(props.reservation.nightlyRate),
            notes: props.reservation.notes ?? '',
            status: props.reservation.reservationStatus,
        });
    }, [props.open, props.room, props.reservation, props.hotel.ratePlans, props.initialDate]);
    const selectedRoom = useMemo(() => props.hotel.rooms.find((room) => room.publicId === form.roomPublicId) ?? props.room, [props.hotel.rooms, form.roomPublicId, props.room]);
    const suggestedRate = useMemo(() => {
        if (!selectedRoom)
            return 0;
        return findSuggestedNightlyRate({
            room: selectedRoom,
            rules: props.hotel.rateRules,
            ratePlanPublicId: form.ratePlanPublicId,
            checkIn: form.checkIn,
            checkOut: form.checkOut,
            adults: form.adults,
            children: form.children,
        });
    }, [form.ratePlanPublicId, form.checkIn, form.checkOut, form.adults, form.children, props.hotel.rateRules, selectedRoom]);
    useEffect(() => {
        if (!props.open || rateTouched || editing)
            return;
        setForm((current) => ({ ...current, nightlyRate: String(suggestedRate) }));
    }, [suggestedRate, rateTouched, editing, props.open]);
    const update = (key, value) => {
        setForm((current) => ({ ...current, [key]: value }));
    };
    const validate = () => {
        if (!selectedRoom)
            return 'Selecciona una habitación.';
        if (!form.guestName.trim())
            return 'El nombre del huésped es obligatorio.';
        if (!form.checkIn || !form.checkOut)
            return 'Selecciona las fechas de entrada y salida.';
        if (form.checkOut <= form.checkIn)
            return 'La salida debe ser posterior a la entrada.';
        if (form.adults < 1 || form.children < 0)
            return 'La ocupación no es válida.';
        if (form.adults + form.children > selectedRoom.type.maxOccupancy) {
            return `La habitación admite un máximo de ${selectedRoom.type.maxOccupancy} huéspedes.`;
        }
        const rate = Number(form.nightlyRate);
        if (!Number.isFinite(rate) || rate < 0)
            return 'La tarifa no es válida.';
        return null;
    };
    const submit = async (event) => {
        event.preventDefault();
        const validation = validate();
        if (validation) {
            setError(validation);
            return;
        }
        const input = {
            reservationPublicId: props.reservation?.publicId,
            reservationRoomPublicId: props.reservation?.reservationRoomPublicId,
            roomPublicId: form.roomPublicId,
            ratePlanPublicId: form.ratePlanPublicId || null,
            guestName: form.guestName.trim(),
            phone: form.phone.trim() || null,
            email: form.email.trim() || null,
            checkIn: form.checkIn,
            checkOut: form.checkOut,
            adults: form.adults,
            children: form.children,
            nightlyRate: Number(form.nightlyRate),
            notes: form.notes.trim() || null,
            status: form.status,
        };
        try {
            setError('');
            if (editing)
                await mutations.update.mutateAsync(input);
            else
                await mutations.create.mutateAsync(input);
            props.onSaved();
            props.onClose();
        }
        catch (mutationError) {
            setError(mutationError instanceof Error ? mutationError.message : 'No se pudo guardar la reserva.');
        }
    };
    const cancel = async () => {
        if (!props.reservation)
            return;
        if (!window.confirm('La reserva se marcará como cancelada y conservará su historial. ¿Continuar?'))
            return;
        try {
            setError('');
            await mutations.cancel.mutateAsync({
                reservationPublicId: props.reservation.publicId,
                reason: 'Cancelada desde el calendario del hotel.',
            });
            props.onSaved();
            props.onClose();
        }
        catch (mutationError) {
            setError(mutationError instanceof Error ? mutationError.message : 'No se pudo cancelar la reserva.');
        }
    };
    const allowedRooms = props.hotel.rooms.filter((room) => room.publicId === form.roomPublicId ||
        (room.isActive && room.status !== 'out_of_service' && room.status !== 'maintenance'));
    const maySubmit = editing ? props.canEdit : props.canCreate;
    return (_jsx(Modal, { open: props.open, onClose: pending ? () => undefined : props.onClose, title: editing ? `Reserva ${props.reservation?.confirmationCode ?? ''}` : `Nueva reserva · Habitación ${props.room?.number ?? ''}`, wide: true, children: _jsxs("form", { className: "reservation-form", onSubmit: submit, children: [_jsxs("label", { className: "field-span-2", children: ["Nombre del hu\u00E9sped", _jsx("input", { value: form.guestName, onChange: (event) => update('guestName', event.target.value), disabled: !maySubmit, required: true })] }), _jsxs("label", { children: ["Entrada", _jsx("input", { type: "date", value: form.checkIn, onChange: (event) => update('checkIn', event.target.value), disabled: !maySubmit, required: true })] }), _jsxs("label", { children: ["Salida", _jsx("input", { type: "date", min: form.checkIn || undefined, value: form.checkOut, onChange: (event) => update('checkOut', event.target.value), disabled: !maySubmit, required: true })] }), _jsxs("label", { children: ["Habitaci\u00F3n", _jsx("select", { value: form.roomPublicId, onChange: (event) => update('roomPublicId', event.target.value), disabled: !maySubmit, children: allowedRooms.map((room) => (_jsxs("option", { value: room.publicId, children: [room.number, " \u00B7 ", room.type.name] }, room.publicId))) })] }), _jsxs("label", { children: ["Plan de tarifa", _jsxs("select", { value: form.ratePlanPublicId, onChange: (event) => { update('ratePlanPublicId', event.target.value); setRateTouched(false); }, disabled: !maySubmit, children: [_jsx("option", { value: "", children: "Tarifa manual" }), props.hotel.ratePlans.map((plan) => _jsx("option", { value: plan.publicId, children: plan.name }, plan.publicId))] })] }), _jsxs("label", { children: ["Adultos", _jsx("input", { type: "number", min: 1, max: selectedRoom?.type.maxAdults ?? 30, value: form.adults, onChange: (event) => update('adults', Number(event.target.value)), disabled: !maySubmit })] }), _jsxs("label", { children: ["Ni\u00F1os", _jsx("input", { type: "number", min: 0, max: selectedRoom?.type.maxChildren ?? 30, value: form.children, onChange: (event) => update('children', Number(event.target.value)), disabled: !maySubmit })] }), _jsxs("label", { children: ["Tarifa por noche", _jsx("input", { type: "number", min: 0, step: "0.01", value: form.nightlyRate, onChange: (event) => { update('nightlyRate', event.target.value); setRateTouched(true); }, disabled: !maySubmit }), _jsxs("small", { children: ["Sugerida: ", props.hotel.hotel.currencyCode, " ", suggestedRate.toFixed(2)] })] }), editing && (_jsxs("label", { children: ["Estado", _jsxs("select", { value: form.status, onChange: (event) => update('status', event.target.value), disabled: !maySubmit, children: [_jsx("option", { value: "preassigned", children: "Preasignada" }), _jsx("option", { value: "confirmed", children: "Confirmada" }), _jsx("option", { value: "checked_in", children: "Ocupada / check-in" }), _jsx("option", { value: "checked_out", children: "Finalizada / check-out" }), _jsx("option", { value: "no_show", children: "No se present\u00F3" })] })] })), _jsxs("label", { children: ["Tel\u00E9fono", _jsx("input", { inputMode: "tel", autoComplete: "tel", value: form.phone, onChange: (event) => update('phone', event.target.value.replace(/[^\d+()\-\s]/g, '')), disabled: !maySubmit })] }), _jsxs("label", { children: ["Correo", _jsx("input", { type: "email", autoComplete: "email", value: form.email, onChange: (event) => update('email', event.target.value), disabled: !maySubmit })] }), _jsxs("label", { className: "field-span-2", children: ["Observaciones", _jsx("textarea", { value: form.notes, onChange: (event) => update('notes', event.target.value), disabled: !maySubmit, rows: 4 })] }), selectedRoom && (_jsxs("div", { className: "capacity-note field-span-2", children: ["Capacidad m\u00E1xima: ", selectedRoom.type.maxOccupancy, " \u00B7 Adultos: ", selectedRoom.type.maxAdults, " \u00B7 Ni\u00F1os: ", selectedRoom.type.maxChildren] })), error && _jsx("div", { className: "form-error field-span-2", role: "alert", children: error }), _jsxs("footer", { className: "form-actions field-span-2", children: [editing && props.canCancel && (_jsx("button", { className: "button button-danger", type: "button", onClick: cancel, disabled: pending, children: "Cancelar reserva" })), _jsx("span", {}), _jsx("button", { className: "button button-secondary", type: "button", onClick: props.onClose, disabled: pending, children: "Cerrar" }), maySubmit && _jsx("button", { className: "button button-primary", disabled: pending, children: pending ? 'Guardando…' : editing ? 'Actualizar' : 'Crear reserva' })] })] }) }));
}
