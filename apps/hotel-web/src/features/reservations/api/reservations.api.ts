import {
  reservationWriteResponseSchema,
  reservationsListResponseSchema,
  type CalendarReservation,
  type ReservationFormInput,
} from '@saas/contracts';
import { httpClient } from '@/shared/api/httpClient';

export interface ReservationRangeQuery {
  from: string;
  to: string;
  branchPublicId?: string;
}

export async function getReservationsWindow(query: ReservationRangeQuery): Promise<CalendarReservation[]> {
  const firstParams = new URLSearchParams({
    from: query.from,
    to: query.to,
    page: '1',
    pageSize: '200',
  });
  if (query.branchPublicId) firstParams.set('branchPublicId', query.branchPublicId);

  const firstRaw = await httpClient<unknown>(`/getReservations?${firstParams}`);
  const first = reservationsListResponseSchema.parse(firstRaw);
  if (first.meta.totalPages <= 1) return first.reservations;

  const remainingPages = await Promise.all(
    Array.from({ length: first.meta.totalPages - 1 }, (_, index) => index + 2).map(async (page) => {
      const params = new URLSearchParams(firstParams);
      params.set('page', String(page));
      const raw = await httpClient<unknown>(`/getReservations?${params}`);
      return reservationsListResponseSchema.parse(raw).reservations;
    }),
  );

  return [first.reservations, ...remainingPages].flat();
}

export async function createReservation(input: ReservationFormInput) {
  const raw = await httpClient<unknown>('/saveReservation', {
    method: 'POST',
    body: {
      roomPublicId: input.roomPublicId,
      ratePlanPublicId: input.ratePlanPublicId ?? undefined,
      guest: {
        firstName: input.guestName,
        lastName: null,
        phone: input.phone,
        email: input.email,
      },
      check_in: input.checkIn,
      check_out: input.checkOut,
      adults: input.adults,
      children: input.children,
      rate: input.nightlyRate,
      notes: input.notes,
    },
  });
  return reservationWriteResponseSchema.parse(raw);
}

export async function updateReservation(input: ReservationFormInput) {
  if (!input.reservationRoomPublicId) throw new Error('Falta el identificador de la asignación de habitación.');
  const raw = await httpClient<unknown>('/updateReservation', {
    method: 'POST',
    body: {
      reservationPublicId: input.reservationPublicId,
      reservationRoomPublicId: input.reservationRoomPublicId,
      roomPublicId: input.roomPublicId,
      ratePlanPublicId: input.ratePlanPublicId ?? undefined,
      guest: {
        firstName: input.guestName,
        phone: input.phone,
        email: input.email,
      },
      check_in: input.checkIn,
      check_out: input.checkOut,
      adults: input.adults,
      children: input.children,
      rate: input.nightlyRate,
      notes: input.notes,
      status: input.status,
    },
  });
  return reservationWriteResponseSchema.parse(raw);
}

export async function moveReservation(input: {
  reservationPublicId: string;
  reservationRoomPublicId: string;
  roomPublicId: string;
}) {
  const raw = await httpClient<unknown>('/updateReservation', {
    method: 'POST',
    body: input,
  });
  return reservationWriteResponseSchema.parse(raw);
}

export async function cancelReservation(input: { reservationPublicId: string; reason: string }) {
  return httpClient<{ success: true; message: string }>('/deleteReservation', {
    method: 'POST',
    body: input,
  });
}
