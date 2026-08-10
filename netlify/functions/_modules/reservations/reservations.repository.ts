import { sql } from '../../_lib/db';
import type { HotelSession } from '../../_lib/auth';
import type { ReservationsListQuery } from './reservations.schemas';

export interface RoomReference {
  id: string;
  public_id: string;
  branch_id: string;
  branch_public_id: string;
  branch_name: string;
  room_number: string;
  room_type_name: string;
  max_occupancy: number;
}

export interface RatePlanReference {
  id: string;
  public_id: string;
  code: string;
  name: string;
}

export interface ReservationReference {
  reservation_id: string;
  reservation_public_id: string;
  reservation_room_id: string;
  reservation_room_public_id: string;
  room_id: string;
  room_public_id: string;
  room_number: string;
  branch_id: string;
  branch_public_id: string;
  rate_plan_id: string | null;
  check_in: string;
  check_out: string;
  adults: number;
  children: number;
  nightly_rate: string;
  reservation_status: string;
  room_status: string;
  notes: string | null;
  guest_id: string | null;
  guest_first_name: string | null;
  guest_last_name: string | null;
  guest_phone: string | null;
  guest_email: string | null;
}

export interface ReservationWriteResult {
  reservation_public_id: string;
  reservation_room_public_id: string;
  confirmation_code: string;
  room_public_id: string;
  room_number: string;
  room_type: string;
  rate_plan: string | null;
  guest_public_id: string;
  guest_name: string;
  phone: string | null;
  check_in: string;
  check_out: string;
  adults: number;
  children: number;
  nightly_rate: string;
  total_amount: string;
  reservation_status: string;
  room_status: string;
  notes: string | null;
  created_at: string;
}

export async function findRooms(
  session: HotelSession,
  input: { roomPublicId: string | null; roomNumber: string | null; branchPublicId: string | null },
): Promise<RoomReference[]> {
  const rows = await sql`
    SELECT
      r.id::text,
      r.public_id::text,
      r.branch_id::text,
      b.public_id::text AS branch_public_id,
      b.name AS branch_name,
      r.room_number,
      rt.name AS room_type_name,
      rt.max_occupancy::int
    FROM rooms r
    JOIN hotel_branches b
      ON b.id = r.branch_id
     AND b.hotel_id = r.hotel_id
    JOIN room_types rt
      ON rt.id = r.room_type_id
     AND rt.hotel_id = r.hotel_id
    WHERE r.hotel_id = ${session.hotelId}::bigint
      AND r.is_active = TRUE
      AND b.is_active = TRUE
      AND (${input.roomPublicId}::uuid IS NULL OR r.public_id = ${input.roomPublicId}::uuid)
      AND (${input.roomPublicId}::uuid IS NOT NULL OR r.room_number = ${input.roomNumber})
      AND (${input.branchPublicId}::uuid IS NULL OR b.public_id = ${input.branchPublicId}::uuid)
      AND (
        ${session.hasExplicitBranchRestrictions} = FALSE
        OR r.branch_id = ANY(${session.branchIds}::bigint[])
      )
    ORDER BY b.id, r.id
    LIMIT 2
  `;

  return rows as unknown as RoomReference[];
}

export async function findRatePlans(
  session: HotelSession,
  input: { ratePlanPublicId: string | null; legacyName: string | null },
): Promise<RatePlanReference[]> {
  const rows = await sql`
    SELECT id::text, public_id::text, code, name
    FROM rate_plans
    WHERE hotel_id = ${session.hotelId}::bigint
      AND is_active = TRUE
      AND (
        (${input.ratePlanPublicId}::uuid IS NOT NULL AND public_id = ${input.ratePlanPublicId}::uuid)
        OR (
          ${input.ratePlanPublicId}::uuid IS NULL
          AND ${input.legacyName}::text IS NOT NULL
          AND (LOWER(code) = LOWER(${input.legacyName}) OR LOWER(name) = LOWER(${input.legacyName}))
        )
      )
    ORDER BY id
    LIMIT 2
  `;
  return rows as unknown as RatePlanReference[];
}

export async function listReservations(session: HotelSession, query: ReservationsListQuery) {
  const offset = (query.page - 1) * query.pageSize;
  const from = query.from ?? null;
  const to = query.to ?? null;
  const branchPublicId = query.branchPublicId ?? null;
  const status = query.status ?? null;

  const rows = await sql`
    SELECT
      res.public_id::text AS reservation_public_id,
      rr.public_id::text AS reservation_room_public_id,
      res.confirmation_code,
      branch.public_id::text AS branch_public_id,
      branch.name AS branch_name,
      room.public_id::text AS room_public_id,
      room.room_number,
      room_type.name AS room_type,
      rate_plan.name AS rate_type,
      rr.quoted_nightly_rate::text AS rate,
      guest.public_id::text AS guest_public_id,
      TRIM(CONCAT_WS(' ', guest.first_name, guest.last_name)) AS guest_name,
      guest.first_name,
      guest.last_name,
      guest.phone,
      guest.email,
      rr.check_in::text,
      rr.check_out::text,
      res.notes,
      booked_by.username AS receptionist,
      rr.adults::int,
      rr.children::int,
      (rr.adults + rr.children)::int AS guests,
      res.status AS reservation_status,
      rr.status AS room_reservation_status,
      CASE
        WHEN res.status = 'cancelled' OR rr.status = 'cancelled' THEN 'cancelled'
        WHEN res.status = 'no_show' OR rr.status = 'no_show' THEN 'no_show'
        WHEN (NOW() AT TIME ZONE ${session.hotelTimezone})::date >= rr.check_in
         AND (NOW() AT TIME ZONE ${session.hotelTimezone})::date < rr.check_out
         AND rr.status IN ('preassigned', 'confirmed', 'occupied') THEN 'occupied'
        WHEN rr.status = 'completed' THEN 'completed'
        ELSE rr.status
      END AS status,
      rr.total_amount::text,
      res.created_at::text,
      res.updated_at::text
    FROM reservations res
    JOIN reservation_rooms rr
      ON rr.reservation_id = res.id
     AND rr.hotel_id = res.hotel_id
    JOIN rooms room
      ON room.id = rr.room_id
     AND room.hotel_id = rr.hotel_id
    JOIN room_types room_type
      ON room_type.id = room.room_type_id
     AND room_type.hotel_id = room.hotel_id
    JOIN hotel_branches branch
      ON branch.id = res.branch_id
     AND branch.hotel_id = res.hotel_id
    LEFT JOIN rate_plans rate_plan
      ON rate_plan.id = rr.rate_plan_id
     AND rate_plan.hotel_id = rr.hotel_id
    LEFT JOIN reservation_guests reservation_guest
      ON reservation_guest.reservation_id = res.id
     AND reservation_guest.hotel_id = res.hotel_id
     AND reservation_guest.is_primary = TRUE
    LEFT JOIN guests guest
      ON guest.id = reservation_guest.guest_id
     AND guest.hotel_id = reservation_guest.hotel_id
    LEFT JOIN users booked_by ON booked_by.id = res.booked_by_user_id
    WHERE res.hotel_id = ${session.hotelId}::bigint
      AND rr.check_in < COALESCE(${to}::date, (NOW() AT TIME ZONE ${session.hotelTimezone})::date + 366)
      AND rr.check_out > COALESCE(${from}::date, (NOW() AT TIME ZONE ${session.hotelTimezone})::date - 31)
      AND (${branchPublicId}::uuid IS NULL OR branch.public_id = ${branchPublicId}::uuid)
      AND (${status}::text IS NULL OR res.status = ${status})
      AND (
        ${session.hasExplicitBranchRestrictions} = FALSE
        OR res.branch_id = ANY(${session.branchIds}::bigint[])
      )
    ORDER BY rr.check_in ASC, room.room_number ASC, res.id ASC
    LIMIT ${query.pageSize}
    OFFSET ${offset}
  `;

  const countRows = await sql`
    SELECT COUNT(*)::int AS total
    FROM reservations res
    JOIN reservation_rooms rr
      ON rr.reservation_id = res.id
     AND rr.hotel_id = res.hotel_id
    JOIN hotel_branches branch
      ON branch.id = res.branch_id
     AND branch.hotel_id = res.hotel_id
    WHERE res.hotel_id = ${session.hotelId}::bigint
      AND rr.check_in < COALESCE(${to}::date, (NOW() AT TIME ZONE ${session.hotelTimezone})::date + 366)
      AND rr.check_out > COALESCE(${from}::date, (NOW() AT TIME ZONE ${session.hotelTimezone})::date - 31)
      AND (${branchPublicId}::uuid IS NULL OR branch.public_id = ${branchPublicId}::uuid)
      AND (${status}::text IS NULL OR res.status = ${status})
      AND (
        ${session.hasExplicitBranchRestrictions} = FALSE
        OR res.branch_id = ANY(${session.branchIds}::bigint[])
      )
  `;

  return {
    rows,
    total: Number((countRows[0] as { total?: number } | undefined)?.total ?? 0),
  };
}

export async function createReservation(input: {
  session: HotelSession;
  room: RoomReference;
  ratePlan: RatePlanReference | null;
  confirmationCode: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  nightlyRate: number;
  notes: string | null;
  guest: {
    firstName: string;
    lastName?: string | null;
    email?: string | null;
    phone?: string | null;
    countryCode?: string | null;
    documentType?: string | null;
    documentNumber?: string | null;
  };
}): Promise<ReservationWriteResult> {
  const { session, room, ratePlan, guest } = input;
  const rows = await sql`
    WITH existing_guest AS (
      SELECT g.id
      FROM guests g
      WHERE g.hotel_id = ${session.hotelId}::bigint
        AND (
          (
            ${guest.documentNumber ?? null}::text IS NOT NULL
            AND g.document_type = ${guest.documentType ?? null}
            AND g.document_number = ${guest.documentNumber ?? null}
          )
          OR (
            ${guest.phone ?? null}::text IS NOT NULL
            AND g.phone = ${guest.phone ?? null}
          )
          OR (
            ${guest.email ?? null}::text IS NOT NULL
            AND LOWER(g.email) = LOWER(${guest.email ?? null})
          )
        )
      ORDER BY g.id
      LIMIT 1
    ),
    updated_guest AS (
      UPDATE guests
         SET first_name = ${guest.firstName},
             last_name = COALESCE(${guest.lastName ?? null}, last_name),
             email = COALESCE(${guest.email ?? null}, email),
             phone = COALESCE(${guest.phone ?? null}, phone),
             country_code = COALESCE(${guest.countryCode ?? null}, country_code),
             document_type = COALESCE(${guest.documentType ?? null}, document_type),
             document_number = COALESCE(${guest.documentNumber ?? null}, document_number),
             updated_at = NOW()
       WHERE id = (SELECT id FROM existing_guest)
       RETURNING id, public_id, first_name, last_name, phone
    ),
    inserted_guest AS (
      INSERT INTO guests (
        hotel_id, first_name, last_name, email, phone,
        country_code, document_type, document_number
      )
      SELECT
        ${session.hotelId}::bigint,
        ${guest.firstName},
        ${guest.lastName ?? null},
        ${guest.email ?? null},
        ${guest.phone ?? null},
        ${guest.countryCode ?? null},
        ${guest.documentType ?? null},
        ${guest.documentNumber ?? null}
      WHERE NOT EXISTS (SELECT 1 FROM existing_guest)
      RETURNING id, public_id, first_name, last_name, phone
    ),
    selected_guest AS (
      SELECT * FROM updated_guest
      UNION ALL
      SELECT * FROM inserted_guest
      LIMIT 1
    ),
    new_reservation AS (
      INSERT INTO reservations (
        hotel_id, branch_id, confirmation_code, status,
        currency_code, notes, booked_by_user_id
      )
      SELECT
        h.id,
        ${room.branch_id}::bigint,
        ${input.confirmationCode},
        'preassigned',
        h.currency_code,
        ${input.notes},
        ${session.userId}::bigint
      FROM hotels h
      WHERE h.id = ${session.hotelId}::bigint
      RETURNING id, public_id, confirmation_code, status, notes, created_at
    ),
    new_reservation_room AS (
      INSERT INTO reservation_rooms (
        hotel_id, reservation_id, room_id, rate_plan_id,
        check_in, check_out, adults, children,
        quoted_nightly_rate, subtotal, taxes, discount, total_amount, status
      )
      SELECT
        ${session.hotelId}::bigint,
        nr.id,
        ${room.id}::bigint,
        ${ratePlan?.id ?? null}::bigint,
        ${input.checkIn}::date,
        ${input.checkOut}::date,
        ${input.adults},
        ${input.children},
        ${input.nightlyRate}::numeric(12,2),
        (${input.nightlyRate}::numeric(12,2) * (${input.checkOut}::date - ${input.checkIn}::date)),
        0,
        0,
        (${input.nightlyRate}::numeric(12,2) * (${input.checkOut}::date - ${input.checkIn}::date)),
        'preassigned'
      FROM new_reservation nr
      RETURNING id, public_id, reservation_id, check_in, check_out, adults, children,
                quoted_nightly_rate, total_amount, status
    ),
    linked_guest AS (
      INSERT INTO reservation_guests (hotel_id, reservation_id, guest_id, is_primary)
      SELECT ${session.hotelId}::bigint, nr.id, sg.id, TRUE
      FROM new_reservation nr
      CROSS JOIN selected_guest sg
      RETURNING guest_id
    ),
    history AS (
      INSERT INTO reservation_status_history (
        hotel_id, reservation_id, old_status, new_status, changed_by, reason
      )
      SELECT ${session.hotelId}::bigint, nr.id, NULL, 'preassigned', ${session.userId}::bigint,
             'Reserva creada.'
      FROM new_reservation nr
      RETURNING id
    ),
    audit AS (
      INSERT INTO audit_logs (
        hotel_id, user_id, module, action, entity_type, entity_id, new_values
      )
      SELECT
        ${session.hotelId}::bigint,
        ${session.userId}::bigint,
        'reservations',
        'create',
        'reservation',
        nr.public_id::text,
        jsonb_build_object(
          'confirmationCode', nr.confirmation_code,
          'roomPublicId', ${room.public_id}::text,
          'checkIn', nrr.check_in,
          'checkOut', nrr.check_out
        )
      FROM new_reservation nr
      CROSS JOIN new_reservation_room nrr
      RETURNING id
    )
    SELECT
      nr.public_id::text AS reservation_public_id,
      nrr.public_id::text AS reservation_room_public_id,
      nr.confirmation_code,
      ${room.public_id}::text AS room_public_id,
      ${room.room_number}::text AS room_number,
      ${room.room_type_name}::text AS room_type,
      ${ratePlan?.name ?? null}::text AS rate_plan,
      sg.public_id::text AS guest_public_id,
      TRIM(CONCAT_WS(' ', sg.first_name, sg.last_name)) AS guest_name,
      sg.phone,
      nrr.check_in::text,
      nrr.check_out::text,
      nrr.adults::int,
      nrr.children::int,
      nrr.quoted_nightly_rate::text AS nightly_rate,
      nrr.total_amount::text,
      nr.status AS reservation_status,
      nrr.status AS room_status,
      nr.notes,
      nr.created_at::text
    FROM new_reservation nr
    CROSS JOIN new_reservation_room nrr
    CROSS JOIN selected_guest sg
  `;

  const row = rows[0] as ReservationWriteResult | undefined;
  if (!row) throw new Error('La reserva no pudo ser creada.');
  return row;
}

export async function findReservationReferences(
  session: HotelSession,
  input: {
    reservationPublicId: string | null;
    reservationRoomPublicId: string | null;
    legacyRoomNumber: string | null;
    legacyCheckIn: string | null;
  },
): Promise<ReservationReference[]> {
  const rows = await sql`
    SELECT
      res.id::text AS reservation_id,
      res.public_id::text AS reservation_public_id,
      rr.id::text AS reservation_room_id,
      rr.public_id::text AS reservation_room_public_id,
      room.id::text AS room_id,
      room.public_id::text AS room_public_id,
      room.room_number,
      branch.id::text AS branch_id,
      branch.public_id::text AS branch_public_id,
      rr.rate_plan_id::text,
      rr.check_in::text,
      rr.check_out::text,
      rr.adults::int,
      rr.children::int,
      rr.quoted_nightly_rate::text AS nightly_rate,
      res.status AS reservation_status,
      rr.status AS room_status,
      res.notes,
      guest.id::text AS guest_id,
      guest.first_name AS guest_first_name,
      guest.last_name AS guest_last_name,
      guest.phone AS guest_phone,
      guest.email AS guest_email
    FROM reservations res
    JOIN reservation_rooms rr
      ON rr.reservation_id = res.id
     AND rr.hotel_id = res.hotel_id
    JOIN rooms room
      ON room.id = rr.room_id
     AND room.hotel_id = rr.hotel_id
    JOIN hotel_branches branch
      ON branch.id = res.branch_id
     AND branch.hotel_id = res.hotel_id
    LEFT JOIN reservation_guests rg
      ON rg.reservation_id = res.id
     AND rg.hotel_id = res.hotel_id
     AND rg.is_primary = TRUE
    LEFT JOIN guests guest
      ON guest.id = rg.guest_id
     AND guest.hotel_id = rg.hotel_id
    WHERE res.hotel_id = ${session.hotelId}::bigint
      AND (
        (${input.reservationRoomPublicId}::uuid IS NOT NULL AND rr.public_id = ${input.reservationRoomPublicId}::uuid)
        OR (
          ${input.reservationRoomPublicId}::uuid IS NULL
          AND ${input.reservationPublicId}::uuid IS NOT NULL
          AND res.public_id = ${input.reservationPublicId}::uuid
        )
        OR (
          ${input.reservationRoomPublicId}::uuid IS NULL
          AND ${input.reservationPublicId}::uuid IS NULL
          AND room.room_number = ${input.legacyRoomNumber}
          AND rr.check_in = ${input.legacyCheckIn}::date
        )
      )
      AND (
        ${session.hasExplicitBranchRestrictions} = FALSE
        OR res.branch_id = ANY(${session.branchIds}::bigint[])
      )
    ORDER BY rr.id
    LIMIT 2
  `;
  return rows as unknown as ReservationReference[];
}

export async function updateReservationRecord(input: {
  session: HotelSession;
  reference: ReservationReference;
  room: RoomReference;
  ratePlan: RatePlanReference | null;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  nightlyRate: number;
  notes: string | null;
  reservationStatus: string;
  roomStatus: string;
  guest: {
    firstName: string;
    lastName: string | null;
    phone: string | null;
    email: string | null;
  };
}): Promise<ReservationWriteResult> {
  const { session, reference, room, ratePlan, guest } = input;
  const rows = await sql`
    WITH previous AS (
      SELECT
        res.id,
        res.public_id,
        res.status AS reservation_status,
        res.notes,
        rr.id AS reservation_room_id,
        rr.status AS room_status,
        rr.room_id,
        rr.check_in,
        rr.check_out,
        rr.adults,
        rr.children,
        rr.quoted_nightly_rate
      FROM reservations res
      JOIN reservation_rooms rr
        ON rr.reservation_id = res.id
       AND rr.hotel_id = res.hotel_id
      WHERE res.hotel_id = ${session.hotelId}::bigint
        AND res.id = ${reference.reservation_id}::bigint
        AND rr.id = ${reference.reservation_room_id}::bigint
    ),
    updated_guest AS (
      UPDATE guests
         SET first_name = ${guest.firstName},
             last_name = ${guest.lastName},
             phone = ${guest.phone},
             email = ${guest.email},
             updated_at = NOW()
       WHERE hotel_id = ${session.hotelId}::bigint
         AND id = ${reference.guest_id}::bigint
       RETURNING id, public_id, first_name, last_name, phone
    ),
    updated_reservation AS (
      UPDATE reservations
         SET branch_id = ${room.branch_id}::bigint,
             status = ${input.reservationStatus},
             notes = ${input.notes},
             cancelled_at = CASE WHEN ${input.reservationStatus} = 'cancelled' THEN COALESCE(cancelled_at, NOW()) ELSE NULL END,
             updated_at = NOW()
       WHERE hotel_id = ${session.hotelId}::bigint
         AND id = ${reference.reservation_id}::bigint
       RETURNING id, public_id, confirmation_code, status, notes, created_at
    ),
    updated_room AS (
      UPDATE reservation_rooms
         SET room_id = ${room.id}::bigint,
             rate_plan_id = ${ratePlan?.id ?? null}::bigint,
             check_in = ${input.checkIn}::date,
             check_out = ${input.checkOut}::date,
             adults = ${input.adults},
             children = ${input.children},
             quoted_nightly_rate = ${input.nightlyRate}::numeric(12,2),
             subtotal = (${input.nightlyRate}::numeric(12,2) * (${input.checkOut}::date - ${input.checkIn}::date)),
             taxes = 0,
             discount = 0,
             total_amount = (${input.nightlyRate}::numeric(12,2) * (${input.checkOut}::date - ${input.checkIn}::date)),
             status = ${input.roomStatus},
             updated_at = NOW()
       WHERE hotel_id = ${session.hotelId}::bigint
         AND id = ${reference.reservation_room_id}::bigint
       RETURNING id, public_id, check_in, check_out, adults, children,
                 quoted_nightly_rate, total_amount, status
    ),
    history AS (
      INSERT INTO reservation_status_history (
        hotel_id, reservation_id, old_status, new_status, changed_by, reason
      )
      SELECT
        ${session.hotelId}::bigint,
        ${reference.reservation_id}::bigint,
        previous.reservation_status,
        ${input.reservationStatus},
        ${session.userId}::bigint,
        'Reserva actualizada.'
      FROM previous
      WHERE previous.reservation_status IS DISTINCT FROM ${input.reservationStatus}
      RETURNING id
    ),
    audit AS (
      INSERT INTO audit_logs (
        hotel_id, user_id, module, action, entity_type, entity_id, old_values, new_values
      )
      SELECT
        ${session.hotelId}::bigint,
        ${session.userId}::bigint,
        'reservations',
        'update',
        'reservation',
        previous.public_id::text,
        jsonb_build_object(
          'roomId', previous.room_id,
          'checkIn', previous.check_in,
          'checkOut', previous.check_out,
          'status', previous.reservation_status
        ),
        jsonb_build_object(
          'roomPublicId', ${room.public_id}::text,
          'checkIn', ${input.checkIn}::date,
          'checkOut', ${input.checkOut}::date,
          'status', ${input.reservationStatus}
        )
      FROM previous
      RETURNING id
    )
    SELECT
      ur.public_id::text AS reservation_public_id,
      urr.public_id::text AS reservation_room_public_id,
      ur.confirmation_code,
      ${room.public_id}::text AS room_public_id,
      ${room.room_number}::text AS room_number,
      ${room.room_type_name}::text AS room_type,
      ${ratePlan?.name ?? null}::text AS rate_plan,
      ug.public_id::text AS guest_public_id,
      TRIM(CONCAT_WS(' ', ug.first_name, ug.last_name)) AS guest_name,
      ug.phone,
      urr.check_in::text,
      urr.check_out::text,
      urr.adults::int,
      urr.children::int,
      urr.quoted_nightly_rate::text AS nightly_rate,
      urr.total_amount::text,
      ur.status AS reservation_status,
      urr.status AS room_status,
      ur.notes,
      ur.created_at::text
    FROM updated_reservation ur
    CROSS JOIN updated_room urr
    CROSS JOIN updated_guest ug
  `;

  const row = rows[0] as ReservationWriteResult | undefined;
  if (!row) throw new Error('La reserva no pudo ser actualizada.');
  return row;
}

export async function cancelReservationRecord(input: {
  session: HotelSession;
  reference: ReservationReference;
  reason: string;
}) {
  const { session, reference } = input;
  const rows = await sql`
    WITH target AS (
      SELECT id, public_id, status, confirmation_code
      FROM reservations
      WHERE hotel_id = ${session.hotelId}::bigint
        AND id = ${reference.reservation_id}::bigint
    ),
    cancelled_rooms AS (
      UPDATE reservation_rooms
         SET status = 'cancelled',
             updated_at = NOW()
       WHERE hotel_id = ${session.hotelId}::bigint
         AND reservation_id = ${reference.reservation_id}::bigint
         AND status <> 'cancelled'
       RETURNING room_id, check_in, check_out
    ),
    cancelled_reservation AS (
      UPDATE reservations
         SET status = 'cancelled',
             cancelled_at = COALESCE(cancelled_at, NOW()),
             cancellation_reason = ${input.reason},
             updated_at = NOW()
       WHERE hotel_id = ${session.hotelId}::bigint
         AND id = ${reference.reservation_id}::bigint
       RETURNING public_id, confirmation_code, status, cancelled_at
    ),
    released_rooms AS (
      UPDATE rooms room
         SET status = 'cleaning',
             updated_at = NOW()
       WHERE room.hotel_id = ${session.hotelId}::bigint
         AND room.status = 'occupied'
         AND EXISTS (
           SELECT 1
           FROM cancelled_rooms cr
           JOIN hotels h ON h.id = room.hotel_id
           WHERE cr.room_id = room.id
             AND (NOW() AT TIME ZONE h.timezone)::date >= cr.check_in
             AND (NOW() AT TIME ZONE h.timezone)::date < cr.check_out
         )
         AND NOT EXISTS (
           SELECT 1
           FROM reservation_rooms other_rr
           JOIN reservations other_res
             ON other_res.id = other_rr.reservation_id
            AND other_res.hotel_id = other_rr.hotel_id
           WHERE other_rr.hotel_id = room.hotel_id
             AND other_rr.room_id = room.id
             AND other_rr.reservation_id <> ${reference.reservation_id}::bigint
             AND other_res.status = 'checked_in'
             AND other_rr.status = 'occupied'
         )
       RETURNING room.id
    ),
    history AS (
      INSERT INTO reservation_status_history (
        hotel_id, reservation_id, old_status, new_status, changed_by, reason
      )
      SELECT
        ${session.hotelId}::bigint,
        target.id,
        target.status,
        'cancelled',
        ${session.userId}::bigint,
        ${input.reason}
      FROM target
      WHERE target.status <> 'cancelled'
      RETURNING id
    ),
    audit AS (
      INSERT INTO audit_logs (
        hotel_id, user_id, module, action, entity_type, entity_id, old_values, new_values
      )
      SELECT
        ${session.hotelId}::bigint,
        ${session.userId}::bigint,
        'reservations',
        'cancel',
        'reservation',
        target.public_id::text,
        jsonb_build_object('status', target.status),
        jsonb_build_object('status', 'cancelled', 'reason', ${input.reason})
      FROM target
      RETURNING id
    )
    SELECT
      cr.public_id::text AS reservation_public_id,
      cr.confirmation_code,
      cr.status,
      cr.cancelled_at::text
    FROM cancelled_reservation cr
  `;

  return rows[0] as
    | {
        reservation_public_id: string;
        confirmation_code: string;
        status: string;
        cancelled_at: string;
      }
    | undefined;
}

export async function findRatePlanById(
  session: HotelSession,
  ratePlanId: string,
): Promise<RatePlanReference | null> {
  const rows = await sql`
    SELECT id::text, public_id::text, code, name
    FROM rate_plans
    WHERE hotel_id = ${session.hotelId}::bigint
      AND id = ${ratePlanId}::bigint
      AND is_active = TRUE
    LIMIT 1
  `;
  return (rows[0] as RatePlanReference | undefined) ?? null;
}
