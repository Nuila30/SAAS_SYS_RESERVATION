import { randomBytes } from 'node:crypto';
import type { HotelSession } from '../../_lib/auth';
import { AppError } from '../../_lib/errors';
import { getDatabaseError } from '../../_lib/database-errors';
import type {
  DeleteReservationInput,
  ReservationsListQuery,
  SaveReservationInput,
  UpdateReservationInput,
} from './reservations.schemas';
import {
  cancelReservationRecord,
  createReservation,
  findRatePlanById,
  findRatePlans,
  findReservationReferences,
  findRooms,
  listReservations,
  updateReservationRecord,
  type RatePlanReference,
  type ReservationWriteResult,
  type RoomReference,
} from './reservations.repository';

function mapWriteResult(row: ReservationWriteResult) {
  const nightlyRate = Number(row.nightly_rate);
  const adults = Number(row.adults);
  const children = Number(row.children);

  return {
    id: row.reservation_public_id,
    publicId: row.reservation_public_id,
    reservationRoomPublicId: row.reservation_room_public_id,
    confirmationCode: row.confirmation_code,
    room: {
      publicId: row.room_public_id,
      number: row.room_number,
      type: row.room_type,
    },
    ratePlan: row.rate_plan,
    nightlyRate,
    totalAmount: Number(row.total_amount),
    guest: {
      publicId: row.guest_public_id,
      name: row.guest_name,
      phone: row.phone,
    },
    checkIn: row.check_in,
    checkOut: row.check_out,
    adults,
    children,
    guests: adults + children,
    status: row.reservation_status,
    roomStatus: row.room_status,
    notes: row.notes,
    createdAt: new Date(row.created_at).toISOString(),

    // Compatibilidad temporal con el frontend antiguo.
    room_number: row.room_number,
    room_type: row.room_type,
    rate_type: row.rate_plan,
    rate: nightlyRate,
    guest_name: row.guest_name,
    check_in: row.check_in,
    check_out: row.check_out,
    phone: row.phone,
  };
}

async function resolveRoom(
  session: HotelSession,
  input: { roomPublicId: string | null; roomNumber: string | null; branchPublicId: string | null },
): Promise<RoomReference> {
  const rooms = await findRooms(session, input);
  if (rooms.length === 0) throw new AppError(404, 'ROOM_NOT_FOUND', 'La habitación no existe o no está disponible para este usuario.');
  if (rooms.length > 1) {
    throw new AppError(
      409,
      'AMBIGUOUS_ROOM',
      'El número de habitación existe en más de una sucursal. Envíe branchPublicId o roomPublicId.',
    );
  }
  return rooms[0] as RoomReference;
}

async function resolveRatePlan(
  session: HotelSession,
  input: { ratePlanPublicId: string | null; legacyName: string | null },
): Promise<RatePlanReference | null> {
  if (!input.ratePlanPublicId && !input.legacyName) return null;
  const plans = await findRatePlans(session, input);
  if (plans.length === 0) throw new AppError(404, 'RATE_PLAN_NOT_FOUND', 'La tarifa seleccionada no existe o está inactiva.');
  if (plans.length > 1) throw new AppError(409, 'AMBIGUOUS_RATE_PLAN', 'La tarifa seleccionada es ambigua.');
  return plans[0] as RatePlanReference;
}

function validateCapacity(room: RoomReference, adults: number, children: number) {
  if (adults + children > room.max_occupancy) {
    throw new AppError(
      400,
      'ROOM_CAPACITY_EXCEEDED',
      `La habitación admite un máximo de ${room.max_occupancy} huéspedes.`,
    );
  }
}

function buildConfirmationCode(): string {
  return `RSV-${randomBytes(8).toString('hex').toUpperCase()}`;
}

function rethrowReservationDatabaseError(error: unknown): never {
  const dbError = getDatabaseError(error);
  if (dbError.code === '23P01' || dbError.constraint === 'ex_reservation_room_no_overlap') {
    throw new AppError(409, 'RESERVATION_OVERLAP', 'La habitación ya tiene una reserva o bloqueo en ese rango.');
  }
  if (dbError.code === '23505') {
    throw new AppError(409, 'DUPLICATE_RESERVATION', 'La reserva ya existe o su código de confirmación está duplicado.');
  }
  if (dbError.code === 'P0001') {
    throw new AppError(409, 'INVENTORY_CONFLICT', dbError.detail ?? 'La habitación no puede reservarse en ese rango.');
  }
  throw error;
}

export async function getReservations(session: HotelSession, query: ReservationsListQuery) {
  const { rows, total } = await listReservations(session, query);
  const reservations = rows.map((raw: unknown) => {
    const row = raw as Record<string, unknown>;
    return {
      publicId: String(row.reservation_public_id),
      reservationRoomPublicId: String(row.reservation_room_public_id),
      confirmationCode: String(row.confirmation_code),
      branch: {
        publicId: String(row.branch_public_id),
        name: String(row.branch_name),
      },
      room: {
        publicId: String(row.room_public_id),
        number: String(row.room_number),
        type: String(row.room_type),
      },
      guest: {
        publicId: row.guest_public_id ? String(row.guest_public_id) : null,
        firstName: row.first_name ? String(row.first_name) : null,
        lastName: row.last_name ? String(row.last_name) : null,
        name: row.guest_name ? String(row.guest_name) : null,
        phone: row.phone ? String(row.phone) : null,
        email: row.email ? String(row.email) : null,
      },
      checkIn: String(row.check_in),
      checkOut: String(row.check_out),
      adults: Number(row.adults),
      children: Number(row.children),
      guests: Number(row.guests),
      nightlyRate: Number(row.rate),
      totalAmount: Number(row.total_amount),
      ratePlan: row.rate_type ? String(row.rate_type) : null,
      status: String(row.status),
      reservationStatus: String(row.reservation_status),
      roomReservationStatus: String(row.room_reservation_status),
      notes: row.notes ? String(row.notes) : null,
      bookedBy: row.receptionist ? String(row.receptionist) : null,
      createdAt: new Date(String(row.created_at)).toISOString(),
      updatedAt: new Date(String(row.updated_at)).toISOString(),

      // Compatibilidad temporal con el calendario existente.
      id: String(row.reservation_public_id),
      room_number: String(row.room_number),
      room_type: String(row.room_type),
      rate_type: row.rate_type ? String(row.rate_type) : null,
      rate: Number(row.rate),
      guest_name: row.guest_name ? String(row.guest_name) : '',
      check_in: String(row.check_in),
      check_out: String(row.check_out),
      phone: row.phone ? String(row.phone) : null,
      receptionist: row.receptionist ? String(row.receptionist) : null,
      created_at: String(row.created_at),
    };
  });

  return {
    success: true as const,
    reservations,
    data: reservations,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function saveReservation(session: HotelSession, input: SaveReservationInput) {
  const room = await resolveRoom(session, input);
  const ratePlan = await resolveRatePlan(session, {
    ratePlanPublicId: input.ratePlanPublicId,
    legacyName: input.ratePlanLegacyName,
  });
  validateCapacity(room, input.adults, input.children);

  try {
    const row = await createReservation({
      session,
      room,
      ratePlan,
      confirmationCode: buildConfirmationCode(),
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      adults: input.adults,
      children: input.children,
      nightlyRate: input.nightlyRate,
      notes: input.notes,
      guest: input.guest,
    });
    return { success: true as const, reservation: mapWriteResult(row) };
  } catch (error) {
    rethrowReservationDatabaseError(error);
  }
}

function mapStatuses(status: string | null, currentReservationStatus: string, currentRoomStatus: string) {
  if (!status) return { reservationStatus: currentReservationStatus, roomStatus: currentRoomStatus };

  const normalized = status.toLowerCase();
  const map: Record<string, { reservationStatus: string; roomStatus: string }> = {
    draft: { reservationStatus: 'draft', roomStatus: 'preassigned' },
    preassigned: { reservationStatus: 'preassigned', roomStatus: 'preassigned' },
    blocked: { reservationStatus: 'confirmed', roomStatus: 'confirmed' },
    confirmed: { reservationStatus: 'confirmed', roomStatus: 'confirmed' },
    occupied: { reservationStatus: 'checked_in', roomStatus: 'occupied' },
    checked_in: { reservationStatus: 'checked_in', roomStatus: 'occupied' },
    completed: { reservationStatus: 'checked_out', roomStatus: 'completed' },
    checked_out: { reservationStatus: 'checked_out', roomStatus: 'completed' },
    cancelled: { reservationStatus: 'cancelled', roomStatus: 'cancelled' },
    no_show: { reservationStatus: 'no_show', roomStatus: 'no_show' },
  };

  const mapped = map[normalized];
  if (!mapped) throw new AppError(400, 'INVALID_STATUS', 'El estado de la reserva no es válido.');
  return mapped;
}

export async function updateReservation(session: HotelSession, input: UpdateReservationInput) {
  const references = await findReservationReferences(session, {
    reservationPublicId: input.reservationPublicId,
    reservationRoomPublicId: input.reservationRoomPublicId,
    legacyRoomNumber: input.legacyRoomNumber,
    legacyCheckIn: input.legacyCheckIn,
  });

  if (references.length === 0) throw new AppError(404, 'RESERVATION_NOT_FOUND', 'No se encontró la reserva.');
  if (references.length > 1) {
    throw new AppError(
      409,
      'MULTI_ROOM_RESERVATION',
      'La reserva contiene varias habitaciones. Envíe reservationRoomPublicId para indicar cuál desea editar.',
    );
  }

  const reference = references[0]!;
  if (!reference.guest_id) {
    throw new AppError(409, 'PRIMARY_GUEST_MISSING', 'La reserva no tiene un huésped principal asociado. Corrija los datos antes de editarla.');
  }

  const room = await resolveRoom(session, {
    roomPublicId: input.roomPublicId ?? (input.roomNumber ? null : reference.room_public_id),
    roomNumber: input.roomNumber,
    branchPublicId: input.branchPublicId,
  });

  const ratePlan =
    input.ratePlanPublicId || input.ratePlanLegacyName
      ? await resolveRatePlan(session, {
          ratePlanPublicId: input.ratePlanPublicId,
          legacyName: input.ratePlanLegacyName,
        })
      : reference.rate_plan_id
        ? await findRatePlanById(session, reference.rate_plan_id)
        : null;

  const checkIn = input.checkIn ?? reference.check_in;
  const checkOut = input.checkOut ?? reference.check_out;
  if (checkOut <= checkIn) throw new AppError(400, 'INVALID_DATES', 'La salida debe ser posterior a la entrada.');

  const adults = input.adults ?? reference.adults;
  const children = input.children ?? reference.children;
  validateCapacity(room, adults, children);

  const statuses = mapStatuses(input.status, reference.reservation_status, reference.room_status);
  const legacyGuestName = input.legacyGuestName;
  const guestFirstName = input.guest?.firstName ?? legacyGuestName ?? reference.guest_first_name ?? '';
  if (!guestFirstName) throw new AppError(400, 'GUEST_REQUIRED', 'El nombre del huésped es requerido.');

  const guest = {
    firstName: guestFirstName,
    lastName:
      input.guest?.lastName === undefined
        ? reference.guest_last_name
        : input.guest.lastName ?? null,
    phone:
      input.guest?.phone !== undefined
        ? input.guest.phone ?? null
        : input.legacyPhone !== undefined
          ? input.legacyPhone ?? null
          : reference.guest_phone,
    email:
      input.guest?.email !== undefined
        ? input.guest.email ?? null
        : input.legacyEmail !== undefined
          ? input.legacyEmail ?? null
          : reference.guest_email,
  };

  try {
    const row = await updateReservationRecord({
      session,
      reference,
      room,
      ratePlan,
      checkIn,
      checkOut,
      adults,
      children,
      nightlyRate: input.nightlyRate ?? Number(reference.nightly_rate),
      notes: input.notes === undefined ? reference.notes : input.notes,
      reservationStatus: statuses.reservationStatus,
      roomStatus: statuses.roomStatus,
      guest,
    });
    return { success: true as const, reservation: mapWriteResult(row) };
  } catch (error) {
    rethrowReservationDatabaseError(error);
  }
}

export async function deleteReservation(session: HotelSession, input: DeleteReservationInput) {
  const references = await findReservationReferences(session, {
    reservationPublicId: input.reservationPublicId,
    reservationRoomPublicId: null,
    legacyRoomNumber: input.legacyRoomNumber,
    legacyCheckIn: input.legacyCheckIn,
  });

  if (references.length === 0) throw new AppError(404, 'RESERVATION_NOT_FOUND', 'No se encontró la reserva.');
  const reference = references[0]!;
  const result = await cancelReservationRecord({ session, reference, reason: input.reason });
  if (!result) throw new AppError(404, 'RESERVATION_NOT_FOUND', 'No se encontró la reserva.');

  return {
    success: true as const,
    message: 'Reserva cancelada correctamente. Los datos históricos fueron conservados.',
    reservation: {
      publicId: result.reservation_public_id,
      confirmationCode: result.confirmation_code,
      status: result.status,
      cancelledAt: new Date(result.cancelled_at).toISOString(),
    },
  };
}
