import { sql } from '../../_lib/db';

export async function syncOccupiedRooms() {
  const rows = await sql`
    WITH active_rooms AS (
      SELECT DISTINCT rr.hotel_id, rr.room_id
      FROM reservation_rooms rr
      JOIN reservations res
        ON res.id = rr.reservation_id
       AND res.hotel_id = rr.hotel_id
      JOIN hotels h ON h.id = rr.hotel_id
      WHERE res.status = 'checked_in'
        AND rr.status = 'occupied'
        AND (NOW() AT TIME ZONE h.timezone)::date >= rr.check_in
        AND (NOW() AT TIME ZONE h.timezone)::date < rr.check_out
    ),
    updated AS (
      UPDATE rooms room
         SET status = 'occupied',
             updated_at = NOW()
       FROM active_rooms active
       WHERE room.hotel_id = active.hotel_id
         AND room.id = active.room_id
         AND room.status IS DISTINCT FROM 'occupied'
       RETURNING room.hotel_id, room.id, room.room_number
    )
    SELECT hotel_id::text, id::text AS room_id, room_number
    FROM updated
    ORDER BY hotel_id, room_number
  `;

  return rows;
}

export async function releaseFinishedRooms() {
  const rows = await sql`
    WITH finished_rooms AS (
      SELECT DISTINCT rr.hotel_id, rr.room_id
      FROM reservation_rooms rr
      JOIN reservations res
        ON res.id = rr.reservation_id
       AND res.hotel_id = rr.hotel_id
      WHERE res.status IN ('checked_out', 'cancelled', 'no_show')
         OR rr.status IN ('completed', 'cancelled', 'no_show')
    ),
    updated AS (
      UPDATE rooms room
         SET status = 'cleaning',
             updated_at = NOW()
       FROM finished_rooms finished
       WHERE room.hotel_id = finished.hotel_id
         AND room.id = finished.room_id
         AND room.status = 'occupied'
         AND NOT EXISTS (
           SELECT 1
           FROM reservation_rooms active_rr
           JOIN reservations active_res
             ON active_res.id = active_rr.reservation_id
            AND active_res.hotel_id = active_rr.hotel_id
           WHERE active_rr.hotel_id = room.hotel_id
             AND active_rr.room_id = room.id
             AND active_res.status = 'checked_in'
             AND active_rr.status = 'occupied'
         )
       RETURNING room.hotel_id, room.id, room.room_number
    )
    SELECT hotel_id::text, id::text AS room_id, room_number
    FROM updated
    ORDER BY hotel_id, room_number
  `;

  return rows;
}
