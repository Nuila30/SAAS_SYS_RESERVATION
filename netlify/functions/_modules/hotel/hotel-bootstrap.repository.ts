import type { HotelSession } from '../../_lib/auth';
import { sql } from '../../_lib/db';

export async function findHotelBootstrap(session: HotelSession) {
  const hotelRows = await sql<{
    public_id: string;
    trade_name: string;
    legal_name: string;
    timezone: string;
    currency_code: string;
    locale: string;
    default_check_in: string;
    default_check_out: string;
    report_display_name: string | null;
    report_footer_text: string | null;
    primary_color: string | null;
    secondary_color: string | null;
    report_image_url: string | null;
    report_image_alt_text: string | null;
  }>`
    SELECT
      h.public_id::text,
      h.trade_name,
      h.legal_name,
      h.timezone,
      h.currency_code,
      COALESCE(hs.locale, 'es-SV') AS locale,
      COALESCE(hs.default_check_in::text, '14:00:00') AS default_check_in,
      COALESCE(hs.default_check_out::text, '12:00:00') AS default_check_out,
      rb.report_hotel_name AS report_display_name,
      rb.report_footer_text,
      rb.primary_color,
      rb.secondary_color,
      rb.report_image_url,
      rb.report_image_alt_text
    FROM hotels h
    LEFT JOIN hotel_settings hs ON hs.hotel_id = h.id
    LEFT JOIN hotel_report_branding rb ON rb.hotel_id = h.id
    WHERE h.id = ${session.hotelId}::bigint
    LIMIT 1
  `;

  const branches = await sql<{
    public_id: string;
    code: string;
    name: string;
    city: string | null;
    timezone: string | null;
  }>`
    SELECT
      hb.public_id::text,
      hb.code,
      hb.name,
      hb.city,
      COALESCE(hb.timezone, ${session.hotelTimezone}) AS timezone
    FROM hotel_branches hb
    WHERE hb.hotel_id = ${session.hotelId}::bigint
      AND hb.is_active = TRUE
      AND (
        ${session.hasExplicitBranchRestrictions} = FALSE
        OR hb.id = ANY(${session.branchIds}::bigint[])
      )
    ORDER BY hb.name
  `;

  const rooms = await sql<{
    public_id: string;
    branch_public_id: string;
    room_type_public_id: string;
    room_number: string;
    floor: string | null;
    status: 'vacant' | 'occupied' | 'cleaning' | 'maintenance' | 'out_of_service';
    is_active: boolean;
    room_type_code: string;
    room_type_name: string;
    max_adults: number;
    max_children: number;
    max_occupancy: number;
    base_price: string | number;
  }>`
    SELECT
      r.public_id::text,
      hb.public_id::text AS branch_public_id,
      rt.public_id::text AS room_type_public_id,
      r.room_number,
      r.floor,
      r.status,
      r.is_active,
      rt.code AS room_type_code,
      rt.name AS room_type_name,
      rt.max_adults,
      rt.max_children,
      rt.max_occupancy,
      rt.base_price
    FROM rooms r
    JOIN hotel_branches hb
      ON hb.id = r.branch_id
     AND hb.hotel_id = r.hotel_id
    JOIN room_types rt
      ON rt.id = r.room_type_id
     AND rt.hotel_id = r.hotel_id
    WHERE r.hotel_id = ${session.hotelId}::bigint
      AND r.is_active = TRUE
      AND rt.is_active = TRUE
      AND hb.is_active = TRUE
      AND (
        ${session.hasExplicitBranchRestrictions} = FALSE
        OR r.branch_id = ANY(${session.branchIds}::bigint[])
      )
    ORDER BY hb.name, r.room_number
  `;

  const ratePlans = await sql<{
    public_id: string;
    code: string;
    name: string;
    currency_code: string;
    refundable: boolean;
    includes_breakfast: boolean;
  }>`
    SELECT
      rp.public_id::text,
      rp.code,
      rp.name,
      rp.currency_code,
      rp.refundable,
      rp.includes_breakfast
    FROM rate_plans rp
    WHERE rp.hotel_id = ${session.hotelId}::bigint
      AND rp.is_active = TRUE
    ORDER BY rp.name
  `;

  const rateRules = await sql<{
    rate_plan_public_id: string;
    room_type_public_id: string;
    price_per_night: string | number;
    min_nights: number;
    max_nights: number | null;
    min_guests: number;
    max_guests: number | null;
    valid_from: string | null;
    valid_to: string | null;
    weekdays: number[];
  }>`
    SELECT
      rp.public_id::text AS rate_plan_public_id,
      rt.public_id::text AS room_type_public_id,
      rr.price_per_night,
      rr.min_nights,
      rr.max_nights,
      rr.min_guests,
      rr.max_guests,
      rr.valid_from::text,
      rr.valid_to::text,
      COALESCE(
        array_agg(rrw.weekday ORDER BY rrw.weekday)
          FILTER (WHERE rrw.weekday IS NOT NULL),
        ARRAY[]::smallint[]
      )::int[] AS weekdays
    FROM rate_rules rr
    JOIN rate_plans rp
      ON rp.id = rr.rate_plan_id
     AND rp.hotel_id = rr.hotel_id
    JOIN room_types rt
      ON rt.id = rr.room_type_id
     AND rt.hotel_id = rr.hotel_id
    LEFT JOIN rate_rule_weekdays rrw ON rrw.rate_rule_id = rr.id
    WHERE rr.hotel_id = ${session.hotelId}::bigint
      AND rr.is_active = TRUE
      AND rp.is_active = TRUE
      AND rt.is_active = TRUE
    GROUP BY rr.id, rp.public_id, rt.public_id
    ORDER BY rp.public_id, rt.public_id, rr.created_at DESC
  `;

  return {
    hotel: hotelRows[0],
    branches,
    rooms,
    ratePlans,
    rateRules,
  };
}
