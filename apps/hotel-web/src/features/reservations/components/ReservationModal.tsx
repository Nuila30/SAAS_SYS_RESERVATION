import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type {
  CalendarReservation,
  HotelBootstrap,
  HotelRoom,
  ReservationFormInput,
} from '@saas/contracts';
import { Modal } from '@/shared/components/Modal';
import { addDays, fromYmd, toYmd } from '@/shared/lib/dates';
import { findSuggestedNightlyRate } from '../lib/pricing';
import { useReservationMutations } from '../hooks/useReservations';

interface ReservationModalProps {
  open: boolean;
  room: HotelRoom | null;
  reservation: CalendarReservation | null;
  hotel: HotelBootstrap;
  initialDate: string;
  canCreate: boolean;
  canEdit: boolean;
  canCancel: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface FormState {
  roomPublicId: string;
  ratePlanPublicId: string;
  guestName: string;
  phone: string;
  email: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  nightlyRate: string;
  notes: string;
  status: string;
}

const emptyState = (room: HotelRoom | null, initialDate = ''): FormState => ({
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

export function ReservationModal(props: ReservationModalProps) {
  const mutations = useReservationMutations();
  const [form, setForm] = useState<FormState>(() => emptyState(props.room, props.initialDate));
  const [error, setError] = useState('');
  const [rateTouched, setRateTouched] = useState(false);
  const editing = Boolean(props.reservation);
  const pending = mutations.create.isPending || mutations.update.isPending || mutations.cancel.isPending;

  useEffect(() => {
    if (!props.open) return;
    setError('');
    setRateTouched(false);
    if (!props.reservation) {
      setForm(emptyState(props.room, props.initialDate));
      return;
    }
    const matchingPlan = props.hotel.ratePlans.find(
      (plan) => plan.name === props.reservation?.ratePlan || plan.code === props.reservation?.ratePlan,
    );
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

  const selectedRoom = useMemo(
    () => props.hotel.rooms.find((room) => room.publicId === form.roomPublicId) ?? props.room,
    [props.hotel.rooms, form.roomPublicId, props.room],
  );

  const suggestedRate = useMemo(() => {
    if (!selectedRoom) return 0;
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
    if (!props.open || rateTouched || editing) return;
    setForm((current) => ({ ...current, nightlyRate: String(suggestedRate) }));
  }, [suggestedRate, rateTouched, editing, props.open]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const validate = (): string | null => {
    if (!selectedRoom) return 'Selecciona una habitación.';
    if (!form.guestName.trim()) return 'El nombre del huésped es obligatorio.';
    if (!form.checkIn || !form.checkOut) return 'Selecciona las fechas de entrada y salida.';
    if (form.checkOut <= form.checkIn) return 'La salida debe ser posterior a la entrada.';
    if (form.adults < 1 || form.children < 0) return 'La ocupación no es válida.';
    if (form.adults + form.children > selectedRoom.type.maxOccupancy) {
      return `La habitación admite un máximo de ${selectedRoom.type.maxOccupancy} huéspedes.`;
    }
    const rate = Number(form.nightlyRate);
    if (!Number.isFinite(rate) || rate < 0) return 'La tarifa no es válida.';
    return null;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }

    const input: ReservationFormInput = {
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
      if (editing) await mutations.update.mutateAsync(input);
      else await mutations.create.mutateAsync(input);
      props.onSaved();
      props.onClose();
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : 'No se pudo guardar la reserva.');
    }
  };

  const cancel = async () => {
    if (!props.reservation) return;
    if (!window.confirm('La reserva se marcará como cancelada y conservará su historial. ¿Continuar?')) return;
    try {
      setError('');
      await mutations.cancel.mutateAsync({
        reservationPublicId: props.reservation.publicId,
        reason: 'Cancelada desde el calendario del hotel.',
      });
      props.onSaved();
      props.onClose();
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : 'No se pudo cancelar la reserva.');
    }
  };

  const allowedRooms = props.hotel.rooms.filter((room) =>
    room.publicId === form.roomPublicId ||
    (room.isActive && room.status !== 'out_of_service' && room.status !== 'maintenance'),
  );
  const maySubmit = editing ? props.canEdit : props.canCreate;

  return (
    <Modal
      open={props.open}
      onClose={pending ? () => undefined : props.onClose}
      title={editing ? `Reserva ${props.reservation?.confirmationCode ?? ''}` : `Nueva reserva · Habitación ${props.room?.number ?? ''}`}
      wide
    >
      <form className="reservation-form" onSubmit={submit}>
        <label className="field-span-2">
          Nombre del huésped
          <input value={form.guestName} onChange={(event) => update('guestName', event.target.value)} disabled={!maySubmit} required />
        </label>

        <label>
          Entrada
          <input type="date" value={form.checkIn} onChange={(event) => update('checkIn', event.target.value)} disabled={!maySubmit} required />
        </label>
        <label>
          Salida
          <input type="date" min={form.checkIn || undefined} value={form.checkOut} onChange={(event) => update('checkOut', event.target.value)} disabled={!maySubmit} required />
        </label>

        <label>
          Habitación
          <select value={form.roomPublicId} onChange={(event) => update('roomPublicId', event.target.value)} disabled={!maySubmit}>
            {allowedRooms.map((room) => (
              <option key={room.publicId} value={room.publicId}>{room.number} · {room.type.name}</option>
            ))}
          </select>
        </label>
        <label>
          Plan de tarifa
          <select value={form.ratePlanPublicId} onChange={(event) => { update('ratePlanPublicId', event.target.value); setRateTouched(false); }} disabled={!maySubmit}>
            <option value="">Tarifa manual</option>
            {props.hotel.ratePlans.map((plan) => <option key={plan.publicId} value={plan.publicId}>{plan.name}</option>)}
          </select>
        </label>

        <label>
          Adultos
          <input type="number" min={1} max={selectedRoom?.type.maxAdults ?? 30} value={form.adults} onChange={(event) => update('adults', Number(event.target.value))} disabled={!maySubmit} />
        </label>
        <label>
          Niños
          <input type="number" min={0} max={selectedRoom?.type.maxChildren ?? 30} value={form.children} onChange={(event) => update('children', Number(event.target.value))} disabled={!maySubmit} />
        </label>

        <label>
          Tarifa por noche
          <input type="number" min={0} step="0.01" value={form.nightlyRate} onChange={(event) => { update('nightlyRate', event.target.value); setRateTouched(true); }} disabled={!maySubmit} />
          <small>Sugerida: {props.hotel.hotel.currencyCode} {suggestedRate.toFixed(2)}</small>
        </label>
        {editing && (
          <label>
            Estado
            <select value={form.status} onChange={(event) => update('status', event.target.value)} disabled={!maySubmit}>
              <option value="preassigned">Preasignada</option>
              <option value="confirmed">Confirmada</option>
              <option value="checked_in">Ocupada / check-in</option>
              <option value="checked_out">Finalizada / check-out</option>
              <option value="no_show">No se presentó</option>
            </select>
          </label>
        )}

        <label>
          Teléfono
          <input inputMode="tel" autoComplete="tel" value={form.phone} onChange={(event) => update('phone', event.target.value.replace(/[^\d+()\-\s]/g, ''))} disabled={!maySubmit} />
        </label>
        <label>
          Correo
          <input type="email" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} disabled={!maySubmit} />
        </label>

        <label className="field-span-2">
          Observaciones
          <textarea value={form.notes} onChange={(event) => update('notes', event.target.value)} disabled={!maySubmit} rows={4} />
        </label>

        {selectedRoom && (
          <div className="capacity-note field-span-2">
            Capacidad máxima: {selectedRoom.type.maxOccupancy} · Adultos: {selectedRoom.type.maxAdults} · Niños: {selectedRoom.type.maxChildren}
          </div>
        )}
        {error && <div className="form-error field-span-2" role="alert">{error}</div>}

        <footer className="form-actions field-span-2">
          {editing && props.canCancel && (
            <button className="button button-danger" type="button" onClick={cancel} disabled={pending}>Cancelar reserva</button>
          )}
          <span />
          <button className="button button-secondary" type="button" onClick={props.onClose} disabled={pending}>Cerrar</button>
          {maySubmit && <button className="button button-primary" disabled={pending}>{pending ? 'Guardando…' : editing ? 'Actualizar' : 'Crear reserva'}</button>}
        </footer>
      </form>
    </Modal>
  );
}
