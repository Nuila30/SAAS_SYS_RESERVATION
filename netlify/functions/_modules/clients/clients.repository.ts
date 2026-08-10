import type { ClientsListQuery } from '@saas/contracts';
import { sql } from '../../_lib/db';

export interface ClientRow {
  public_id: string;
  trade_name: string;
  legal_name: string;
  logo_url: string | null;
  email: string | null;
  phone: string | null;
  country_code: string;
  city: string | null;
  plan_code: string | null;
  plan_name: string | null;
  subscription_status: string | null;
  rooms_count: number;
  users_count: number;
  renewal_date: string | Date | null;
  created_at: string | Date;
}

export async function findClients(query: ClientsListQuery) {
  const offset = (query.page - 1) * query.pageSize;
  const searchPattern = `%${query.search}%`;
  const status = query.status ?? null;

  const rows = await sql`
    SELECT
      h.public_id::text,
      h.trade_name,
      h.legal_name,
      image.public_url AS logo_url,
      h.email,
      h.phone,
      h.country_code,
      branch.city,
      plan.code AS plan_code,
      plan.name AS plan_name,
      CASE WHEN h.status = 'suspended' THEN 'suspended' ELSE subscription.status END AS subscription_status,
      COALESCE(room_count.value, 0)::int AS rooms_count,
      COALESCE(user_count.value, 0)::int AS users_count,
      subscription.current_period_end::text AS renewal_date,
      h.created_at::text
    FROM hotels h
    LEFT JOIN LATERAL (
      SELECT hs.plan_id, hs.status, hs.current_period_end
      FROM hotel_subscriptions hs
      WHERE hs.hotel_id = h.id
      ORDER BY hs.created_at DESC
      LIMIT 1
    ) subscription ON TRUE
    LEFT JOIN saas_plans plan ON plan.id = subscription.plan_id
    LEFT JOIN hotel_branding branding ON branding.hotel_id = h.id
    LEFT JOIN hotel_media_assets image ON image.id = branding.profile_image_asset_id
    LEFT JOIN LATERAL (
      SELECT hb.city FROM hotel_branches hb
      WHERE hb.hotel_id = h.id AND hb.is_active = TRUE
      ORDER BY hb.id
      LIMIT 1
    ) branch ON TRUE
    LEFT JOIN LATERAL (
      SELECT COUNT(*) AS value FROM rooms r WHERE r.hotel_id = h.id AND r.is_active = TRUE
    ) room_count ON TRUE
    LEFT JOIN LATERAL (
      SELECT COUNT(*) AS value FROM hotel_users hu WHERE hu.hotel_id = h.id AND hu.status = 'active'
    ) user_count ON TRUE
    WHERE (${query.search} = '' OR h.trade_name ILIKE ${searchPattern} OR h.legal_name ILIKE ${searchPattern} OR h.email ILIKE ${searchPattern} OR branch.city ILIKE ${searchPattern})
      AND (${status}::text IS NULL OR (CASE WHEN h.status = 'suspended' THEN 'suspended' ELSE subscription.status END) = ${status})
    ORDER BY h.created_at DESC, h.id DESC
    LIMIT ${query.pageSize}
    OFFSET ${offset}
  ` as ClientRow[];

  const countRows = await sql`
    SELECT COUNT(*)::int AS total
    FROM hotels h
    LEFT JOIN LATERAL (
      SELECT hs.status
      FROM hotel_subscriptions hs
      WHERE hs.hotel_id = h.id
      ORDER BY hs.created_at DESC
      LIMIT 1
    ) subscription ON TRUE
    LEFT JOIN LATERAL (
      SELECT hb.city FROM hotel_branches hb
      WHERE hb.hotel_id = h.id AND hb.is_active = TRUE
      ORDER BY hb.id
      LIMIT 1
    ) branch ON TRUE
    WHERE (${query.search} = '' OR h.trade_name ILIKE ${searchPattern} OR h.legal_name ILIKE ${searchPattern} OR h.email ILIKE ${searchPattern} OR branch.city ILIKE ${searchPattern})
      AND (${status}::text IS NULL OR (CASE WHEN h.status = 'suspended' THEN 'suspended' ELSE subscription.status END) = ${status})
  `;

  return { rows, total: Number((countRows[0] as { total?: number } | undefined)?.total ?? 0) };
}
