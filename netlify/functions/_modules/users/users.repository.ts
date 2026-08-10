import { sql } from '../../_lib/db';
import type { HotelSession } from '../../_lib/auth';

export interface HotelUserRow {
  public_id: string;
  username: string;
  full_name: string;
  global_status: string;
  membership_status: string;
  roles: string[];
  created_at: string;
}

export async function findHotelUsers(session: HotelSession, roleCodes: string[] | null) {
  const rows = await sql`
    SELECT
      u.public_id::text,
      u.username,
      u.full_name,
      u.global_status,
      hu.status AS membership_status,
      COALESCE(role_data.roles, ARRAY[]::text[]) AS roles,
      u.created_at::text
    FROM hotel_users hu
    JOIN users u ON u.id = hu.user_id
    LEFT JOIN LATERAL (
      SELECT array_agg(DISTINCT r.code ORDER BY r.code) AS roles
      FROM hotel_user_roles hur
      JOIN roles r ON r.id = hur.role_id
      WHERE hur.hotel_id = hu.hotel_id
        AND hur.user_id = hu.user_id
    ) role_data ON TRUE
    WHERE hu.hotel_id = ${session.hotelId}::bigint
      AND (
        ${roleCodes}::text[] IS NULL
        OR EXISTS (
          SELECT 1
          FROM hotel_user_roles hur_filter
          JOIN roles r_filter ON r_filter.id = hur_filter.role_id
          WHERE hur_filter.hotel_id = hu.hotel_id
            AND hur_filter.user_id = hu.user_id
            AND r_filter.code = ANY(${roleCodes}::text[])
        )
      )
    ORDER BY u.full_name ASC, u.username ASC
  `;

  return rows as unknown as HotelUserRow[];
}
